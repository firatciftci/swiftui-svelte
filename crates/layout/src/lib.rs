#![no_std]

extern crate alloc;

mod style;

use alloc::vec;
use alloc::string::String;
use alloc::vec::Vec;
use core::alloc::{GlobalAlloc, Layout as Allocation};
use core::ffi::c_void;
use taffy::prelude::*;
use taffy::style::{AlignItemsKeyword, BoxSizing};
use taffy::util::{MaybeMath, MaybeResolve, ResolveOrZero};
use taffy::geometry::Point;
use taffy::{
    Baselines, Cache, CacheTree, CollapsibleMarginSet, CompactLength, LayoutBlockContainer, LayoutContainingBlock, LayoutFlexboxContainer,
    LayoutGridContainer, LayoutInput, LayoutOutput, LayoutPartialTree, OofCandidates, RequestedAxis, RunMode, ScrollableOverflow,
    SizingMode, TraversePartialTree, TraverseTree, compute_block_layout, compute_cached_layout, compute_flexbox_layout,
    compute_grid_layout, compute_hidden_layout, compute_oof_layout,
};

#[repr(C)]
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct SNSize {
    pub width: f32,
    pub height: f32,
    pub baseline: f32,
    pub top_positive: f32,
    pub top_negative: f32,
    pub bottom_positive: f32,
    pub bottom_negative: f32,
}

impl SNSize {
    const EMPTY: Self = Self::sized(0.0, 0.0, f32::NAN);

    const fn sized(width: f32, height: f32, baseline: f32) -> Self {
        Self { width, height, baseline, top_positive: 0.0, top_negative: 0.0, bottom_positive: 0.0, bottom_negative: 0.0 }
    }

    fn top(&self) -> CollapsibleMarginSet {
        CollapsibleMarginSet::from_margin(self.top_positive).collapse_with_margin(self.top_negative)
    }

    fn bottom(&self) -> CollapsibleMarginSet {
        CollapsibleMarginSet::from_margin(self.bottom_positive).collapse_with_margin(self.bottom_negative)
    }
}

fn extreme(set: CollapsibleMarginSet, sign: f32) -> f32 {
    let (mut low, mut high) = (0_u32, f32::INFINITY.to_bits());
    while low < high {
        let middle = low + (high - low).div_ceil(2);
        if set.collapse_with_margin(sign * f32::from_bits(middle)) == set {
            low = middle;
        } else {
            high = middle - 1;
        }
    }
    sign * f32::from_bits(low)
}

#[repr(C)]
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct SNInline {
    pub size: f32,
    pub insets: f32,
}

#[repr(C)]
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct SNFrame {
    pub x: f32,
    pub y: f32,
    pub width: f32,
    pub height: f32,
}

pub type SNProbe = extern "C" fn(context: *mut c_void, tag: u32, width: f32, height: f32, baseline: bool) -> SNSize;

const PROBE_SLOTS: usize = 6;

#[derive(Clone, Copy)]
struct Probe {
    width: f32,
    height: f32,
    baseline: bool,
    result: SNSize,
}

struct Node {
    raw: Vec<f64>,
    is_rtl: bool,
    style: Style,
    order: i32,
    is_root: bool,
    tag: Option<u32>,
    parent: Option<usize>,
    children: Vec<NodeId>,
    ordered: Vec<NodeId>,
    is_order_dirty: bool,
    cache: Cache,
    layout: Layout,
    hoisted: Vec<NodeId>,
    probes: [Option<Probe>; PROBE_SLOTS],
    margins: (CollapsibleMarginSet, CollapsibleMarginSet, bool),
    next_probe: usize,
}

impl Node {
    fn new() -> Self {
        Node {
            raw: Vec::new(),
            is_rtl: false,
            style: style::decode(&[], false).style,
            order: 0,
            is_root: false,
            tag: None,
            parent: None,
            children: Vec::new(),
            ordered: Vec::new(),
            is_order_dirty: false,
            cache: Cache::new(),
            layout: Layout::with_order(0),
            hoisted: Vec::new(),
            probes: [None; PROBE_SLOTS],
            margins: (CollapsibleMarginSet::ZERO, CollapsibleMarginSet::ZERO, false),
            next_probe: 0,
        }
    }

    fn decode(&mut self) {
        let decoded = style::decode(&self.raw, self.is_rtl);
        self.style = decoded.style;
        self.order = decoded.order;
        if self.is_root && self.style.position == Position::Static {
            self.style.position = Position::Relative;
        }
    }
}

pub struct Tree {
    nodes: Vec<Option<Node>>,
    free: Vec<usize>,
    probe: Option<(SNProbe, *mut c_void)>,
    wants_baselines: bool,
}

impl Default for Tree {
    fn default() -> Self {
        Self::new()
    }
}

impl Tree {
    pub fn new() -> Self {
        Tree { nodes: Vec::new(), free: Vec::new(), probe: None, wants_baselines: false }
    }

    fn node(&self, id: NodeId) -> &Node {
        self.nodes[usize::from(id)].as_ref().expect("live layout node")
    }

    fn node_mut(&mut self, id: NodeId) -> &mut Node {
        self.nodes[usize::from(id)].as_mut().expect("live layout node")
    }

    fn at(&mut self, index: usize) -> Option<&mut Node> {
        self.nodes.get_mut(index).and_then(Option::as_mut)
    }

    pub fn create(&mut self) -> u32 {
        let node = Some(Node::new());
        if let Some(index) = self.free.pop() {
            self.nodes[index] = node;
            index as u32
        } else {
            self.nodes.push(node);
            (self.nodes.len() - 1) as u32
        }
    }

    pub fn remove(&mut self, id: u32) {
        let index = id as usize;
        let Some(node) = self.nodes.get_mut(index).and_then(Option::take) else { return };
        for child in node.children {
            if let Some(child) = self.at(usize::from(child)) {
                child.parent = None;
            }
        }
        if let Some(parent) = node.parent {
            if let Some(parent_node) = self.at(parent) {
                parent_node.children.retain(|child| usize::from(*child) != index);
                parent_node.is_order_dirty = true;
            }
            self.mark_dirty(parent);
        }
        self.free.push(index);
    }

    pub fn set_style(&mut self, id: u32, values: &[f64]) {
        let index = id as usize;
        let Some(node) = self.at(index) else { return };
        if node.raw == values {
            return;
        }
        node.raw = values.to_vec();
        let order = node.order;
        node.decode();
        let parent = node.parent;
        if node.order != order {
            if let Some(parent) = parent.and_then(|parent| self.at(parent)) {
                parent.is_order_dirty = true;
            }
        }
        self.mark_dirty(index);
    }

    pub fn set_tag(&mut self, id: u32, tag: Option<u32>) {
        let index = id as usize;
        let Some(node) = self.at(index) else { return };
        let is_measured = node.tag.is_some();
        node.tag = tag;
        if is_measured != tag.is_some() {
            self.mark_dirty(index);
        }
    }

    pub fn set_children(&mut self, id: u32, children: &[u32]) {
        let index = id as usize;
        let Some(node) = self.at(index) else { return };
        if node.children.len() == children.len() && node.children.iter().zip(children).all(|(a, b)| usize::from(*a) == *b as usize)
        {
            return;
        }
        let previous = core::mem::take(&mut node.children);
        for child in previous {
            if let Some(child) = self.at(usize::from(child)) {
                child.parent = None;
            }
        }
        let mut list = Vec::with_capacity(children.len());
        for &child in children {
            if let Some(child_node) = self.at(child as usize) {
                child_node.parent = Some(index);
                list.push(NodeId::from(child as usize));
            }
        }
        if let Some(node) = self.at(index) {
            node.children = list;
            node.is_order_dirty = true;
        }
        self.mark_dirty(index);
    }

    pub fn mark_dirty(&mut self, index: usize) {
        let mut current = Some(index);
        while let Some(index) = current {
            let Some(node) = self.at(index) else { return };
            node.cache.clear();
            node.probes = [None; PROBE_SLOTS];
            current = node.parent;
        }
    }

    fn clear_level(&mut self, index: usize) {
        let Some(node) = self.at(index) else { return };
        node.cache.clear();
        let children = node.children.clone();
        for child in children {
            if let Some(child) = self.at(usize::from(child)) {
                child.cache.clear();
            }
        }
    }

    fn prepare(&mut self, index: usize, is_rtl: bool) {
        let mut stack = vec![index];
        while let Some(index) = stack.pop() {
            let Some(node) = self.at(index) else { continue };
            if node.is_rtl != is_rtl {
                node.is_rtl = is_rtl;
                node.decode();
                node.cache.clear();
                node.probes = [None; PROBE_SLOTS];
            }
            if node.is_order_dirty {
                node.is_order_dirty = false;
                let mut ordered = node.children.clone();
                let nodes = &self.nodes;
                let order = |child: &NodeId| nodes[usize::from(*child)].as_ref().map_or(0, |node| node.order);
                if ordered.iter().any(|child| order(child) != 0) {
                    ordered.sort_by_key(order);
                }
                if let Some(node) = self.at(index) {
                    node.ordered = ordered;
                }
            }
            let Some(node) = self.at(index) else { continue };
            stack.extend(node.children.iter().map(|child| usize::from(*child)));
        }
    }

    #[allow(clippy::too_many_arguments)]
    pub fn compute(
        &mut self,
        id: u32,
        known: Size<Option<f32>>,
        available: Size<AvailableSpace>,
        parent: Size<Option<f32>>,
        is_rtl: bool,
        perform: bool,
        wants_baselines: bool,
        stretches: bool,
        collapses: bool,
        probe: SNProbe,
        context: *mut c_void,
    ) -> SNSize {
        let index = id as usize;
        let Some(node) = self.at(index) else { return SNSize::EMPTY };
        if !node.is_root {
            node.is_root = true;
            node.decode();
            node.cache.clear();
        }
        self.prepare(index, is_rtl);
        if wants_baselines {
            self.clear_level(index);
        }
        self.probe = Some((probe, context));
        self.wants_baselines = wants_baselines;
        let known = if stretches { self.stretched(index, known, available, parent) } else { known };
        let inputs = LayoutInput {
            run_mode: if perform { RunMode::PerformLayout } else { RunMode::ComputeSize },
            sizing_mode: SizingMode::InherentSize,
            axis: RequestedAxis::Both,
            known_dimensions: known,
            known_dimensions_are_definite: Size { width: true, height: true },
            parent_size: parent,
            available_space: available,
            vertical_margins_are_collapsible: Line { start: collapses, end: collapses },
        };
        let output = self.fit(NodeId::from(index), inputs);
        if wants_baselines {
            self.clear_level(index);
        }
        self.probe = None;
        self.wants_baselines = false;
        if perform {
            let node = self.node_mut(NodeId::from(index));
            node.layout.size = output.size;
            node.layout.location = Point::ZERO;
        }
        SNSize {
            top_positive: extreme(output.top_margin, 1.0),
            top_negative: extreme(output.top_margin, -1.0),
            bottom_positive: extreme(output.bottom_margin, 1.0),
            bottom_negative: extreme(output.bottom_margin, -1.0),
            ..SNSize::sized(output.size.width, output.size.height, output.baselines.first.unwrap_or(f32::NAN))
        }
    }

    fn fit(&mut self, id: NodeId, inputs: LayoutInput) -> LayoutOutput {
        let output = self.compute_child_layout(id, inputs);
        let AvailableSpace::Definite(space) = inputs.available_space.width else { return output };
        if inputs.known_dimensions.width.is_some()
            || output.size.width <= space
            || self.node(id).style.size.width.tag() != CompactLength::FIT_CONTENT_KEYWORD_TAG
        {
            return output;
        }
        let minimum = self
            .compute_child_layout(
                id,
                LayoutInput {
                    run_mode: RunMode::ComputeSize,
                    axis: RequestedAxis::Horizontal,
                    available_space: Size { width: AvailableSpace::MinContent, height: inputs.available_space.height },
                    ..inputs
                },
            )
            .size
            .width;
        let known = Size { width: Some(minimum.max(space)), height: inputs.known_dimensions.height };
        self.compute_child_layout(id, LayoutInput { known_dimensions: known, ..inputs })
    }

    pub fn contain(
        &mut self,
        id: u32,
        known_width: Option<f32>,
        available: AvailableSpace,
        parent: Size<Option<f32>>,
        is_rtl: bool,
        stretches: bool,
    ) -> SNInline {
        let index = id as usize;
        let Some(node) = self.at(index) else { return SNInline { size: 0.0, insets: 0.0 } };
        if !node.is_root {
            node.is_root = true;
            node.decode();
            node.cache.clear();
        }
        self.prepare(index, is_rtl);
        let insets = {
            let style = &self.node(NodeId::from(index)).style;
            let calc = |_, _| 0.0;
            (style.padding.resolve_or_zero(parent.width, calc) + style.border.resolve_or_zero(parent.width, calc)).sum_axes().width
        };
        let space = Size { width: available, height: AvailableSpace::MaxContent };
        let known = Size { width: known_width, height: None };
        let known = if stretches { self.stretched(index, known, space, parent) } else { known };
        if let Some(width) = known.width {
            return SNInline { size: width, insets };
        }
        let id = NodeId::from(index);
        let ordered = core::mem::take(&mut self.node_mut(id).ordered);
        self.node_mut(id).cache.clear();
        let output = self.compute_child_layout(
            id,
            LayoutInput {
                run_mode: RunMode::ComputeSize,
                sizing_mode: SizingMode::InherentSize,
                axis: RequestedAxis::Both,
                known_dimensions: Size::NONE,
                known_dimensions_are_definite: Size { width: true, height: true },
                parent_size: parent,
                available_space: space,
                vertical_margins_are_collapsible: Line::FALSE,
            },
        );
        let node = self.node_mut(id);
        node.ordered = ordered;
        node.cache.clear();
        SNInline { size: output.size.width, insets }
    }

    fn stretched(&self, index: usize, known: Size<Option<f32>>, available: Size<AvailableSpace>, parent: Size<Option<f32>>) -> Size<Option<f32>> {
        let Some(node) = self.nodes[index].as_ref() else { return known };
        let style = &node.style;
        let calc = |_, _| 0.0;
        let ratio = style.aspect_ratio;
        let padding = style.padding.resolve_or_zero(parent.width, calc);
        let border = style.border.resolve_or_zero(parent.width, calc);
        let edges = (padding + border).sum_axes();
        let adjustment = if style.box_sizing == BoxSizing::ContentBox { edges } else { Size::ZERO };
        let minimum = style.min_size.maybe_resolve(parent, calc).maybe_apply_aspect_ratio(ratio).maybe_add(adjustment);
        let maximum = style.max_size.maybe_resolve(parent, calc).maybe_apply_aspect_ratio(ratio).maybe_add(adjustment);
        let styled = style.size.maybe_resolve(parent, calc).maybe_apply_aspect_ratio(ratio).maybe_add(adjustment);
        let fill = Size {
            width: if style.size.width.is_auto() { available.width.into_option().maybe_clamp(minimum.width, maximum.width) } else { None },
            height: None,
        };
        known.or(styled.maybe_clamp(minimum, maximum)).or(fill).maybe_max(edges)
    }

    pub fn frame(&self, id: u32) -> SNFrame {
        let Some(node) = self.nodes.get(id as usize).and_then(Option::as_ref) else {
            return SNFrame { x: 0.0, y: 0.0, width: 0.0, height: 0.0 };
        };
        let layout = &node.layout;
        SNFrame { x: layout.location.x, y: layout.location.y, width: layout.size.width, height: layout.size.height }
    }

    fn wants_baseline(&self, id: NodeId) -> bool {
        if self.wants_baselines {
            return true;
        }
        let node = self.node(id);
        let Some(parent) = node.parent.and_then(|parent| self.nodes[parent].as_ref()) else { return false };
        match parent.style.display {
            Display::Flex | Display::Grid => {
                let alignment = node.style.align_self.unwrap_or(parent.style.align_items);
                alignment.keyword == AlignItemsKeyword::Baseline
            }
            _ => false,
        }
    }

    fn call_probe(&mut self, id: NodeId, width: f32, height: f32, baseline: bool) -> SNSize {
        let node = self.node(id);
        let found = node.probes.iter().flatten().find(|probe| {
            same(probe.width, width) && same(probe.height, height) && (probe.baseline || !baseline)
        });
        if let Some(found) = found {
            return found.result;
        }
        let Some(tag) = node.tag else { return SNSize::EMPTY };
        let Some((probe, context)) = self.probe else { return SNSize::EMPTY };
        let result = probe(context, tag, width, height, baseline);
        let node = self.node_mut(id);
        let slot = node.next_probe;
        node.probes[slot] = Some(Probe { width, height, baseline, result });
        node.next_probe = (slot + 1) % PROBE_SLOTS;
        result
    }

    fn fitted(&self, id: NodeId, width: f32, baseline: bool) -> Option<SNSize> {
        self.node(id)
            .probes
            .iter()
            .flatten()
            .find(|probe| probe.height.is_nan() && probe.result.width == width && (probe.baseline || !baseline))
            .map(|probe| probe.result)
    }

    fn compute_measured(&mut self, id: NodeId, inputs: LayoutInput) -> LayoutOutput {
        let (edges, size, minimum, maximum, ratio, is_collapsible, is_adjoining) = {
            let style = &self.node(id).style;
            let calc = |_, _| 0.0;
            let parent = inputs.parent_size;
            let padding = style.padding.resolve_or_zero(parent.width, calc);
            let border = style.border.resolve_or_zero(parent.width, calc);
            let edges = (padding + border).sum_axes();
            let adjustment = if style.box_sizing == BoxSizing::ContentBox { edges } else { Size::ZERO };
            let (size, minimum, maximum, ratio) = match inputs.sizing_mode {
                SizingMode::ContentSize => (inputs.known_dimensions, Size::NONE, Size::NONE, None),
                SizingMode::InherentSize => {
                    let ratio = style.aspect_ratio;
                    let size = style.size.maybe_resolve(parent, calc).maybe_apply_aspect_ratio(ratio).maybe_add(adjustment);
                    let minimum =
                        style.min_size.maybe_resolve(parent, calc).maybe_apply_aspect_ratio(ratio).maybe_add(adjustment);
                    let maximum = style.max_size.maybe_resolve(parent, calc).maybe_add(adjustment);
                    (inputs.known_dimensions.or(size), minimum, maximum, ratio)
                }
            };
            let is_adjoining = style.display == Display::Block && !style.position.is_out_of_flow();
            let is_collapsible = is_adjoining
                && edges.height == 0.0
                && !matches!(size.height, Some(height) if height > 0.0)
                && !matches!(minimum.height, Some(height) if height > 0.0);
            (edges, size, minimum, maximum, ratio, is_collapsible, is_adjoining)
        };
        let wants_baseline = self.wants_baseline(id);
        let width = match size.width {
            Some(width) => width,
            None => match inputs.available_space.width {
                AvailableSpace::MinContent => self.call_probe(id, 0.0, f32::NAN, false).width,
                AvailableSpace::MaxContent => self.call_probe(id, f32::NAN, f32::NAN, wants_baseline).width,
                AvailableSpace::Definite(available) => {
                    let widest = self.call_probe(id, f32::NAN, f32::NAN, wants_baseline).width;
                    if widest <= available { widest } else { self.call_probe(id, 0.0, f32::NAN, false).width.max(available) }
                }
            },
        }
        .maybe_clamp(minimum.width, maximum.width);
        let is_width_only = inputs.axis == RequestedAxis::Horizontal;
        let mut baseline = f32::NAN;
        let mut measured = None;
        let height = match size.height {
            Some(height) => height,
            None if is_width_only => 0.0,
            None => match ratio {
                Some(ratio) if ratio > 0.0 => width / ratio,
                _ => {
                    let probed =
                        self.fitted(id, width, wants_baseline).unwrap_or_else(|| self.call_probe(id, width, f32::NAN, wants_baseline));
                    baseline = probed.baseline;
                    measured = Some(probed);
                    probed.height
                }
            },
        }
        .maybe_clamp(minimum.height, maximum.height);
        if wants_baseline && baseline.is_nan() {
            baseline = self.call_probe(id, width, height, true).baseline;
        }
        let size = Size { width: width.max(edges.width), height: height.max(edges.height) };
        let margins = match measured {
            Some(probed) => probed,
            None if is_adjoining && !is_width_only => {
                self.fitted(id, width, false).unwrap_or_else(|| self.call_probe(id, width, f32::NAN, false))
            }
            None => SNSize::EMPTY,
        };
        let mut output =
            LayoutOutput::from_sizes_and_baselines(size, ScrollableOverflow::ZERO, Baselines::from_first(baseline.is_finite().then_some(baseline)));
        output.top_margin = margins.top();
        output.bottom_margin = margins.bottom();
        output.margins_can_collapse_through = is_collapsible && size.height == 0.0;
        output.oof_candidates = OofCandidates::NONE;
        output
    }
}

fn same(a: f32, b: f32) -> bool {
    a == b || (a.is_nan() && b.is_nan())
}

pub struct ChildIter<'a>(core::slice::Iter<'a, NodeId>);

impl Iterator for ChildIter<'_> {
    type Item = NodeId;

    fn next(&mut self) -> Option<NodeId> {
        self.0.next().copied()
    }
}

impl TraversePartialTree for Tree {
    type ChildIter<'a> = ChildIter<'a>;

    fn child_ids(&self, id: NodeId) -> Self::ChildIter<'_> {
        ChildIter(self.node(id).ordered.iter())
    }

    fn child_count(&self, id: NodeId) -> usize {
        self.node(id).ordered.len()
    }

    fn get_child_id(&self, id: NodeId, index: usize) -> NodeId {
        self.node(id).ordered[index]
    }
}

impl TraverseTree for Tree {}

impl LayoutPartialTree for Tree {
    type CoreContainerStyle<'a> = &'a Style;
    type CustomIdent = String;

    fn get_core_container_style(&self, id: NodeId) -> Self::CoreContainerStyle<'_> {
        &self.node(id).style
    }

    fn set_unrounded_layout(&mut self, id: NodeId, layout: &Layout) {
        self.node_mut(id).layout = *layout;
    }

    fn compute_child_layout(&mut self, id: NodeId, inputs: LayoutInput) -> LayoutOutput {
        if inputs.run_mode == RunMode::PerformHiddenLayout {
            return compute_hidden_layout(self, id);
        }
        let mut output = compute_cached_layout(self, id, inputs, |tree, id, inputs| {
            let node = tree.node(id);
            if node.tag.is_some() && node.children.is_empty() {
                return tree.compute_measured(id, inputs);
            }
            let mut output = match node.style.display {
                Display::Flex => compute_flexbox_layout(tree, id, inputs),
                Display::Grid => compute_grid_layout(tree, id, inputs),
                Display::None => compute_hidden_layout(tree, id),
                _ => compute_block_layout(tree, id, inputs, None),
            };
            if inputs.run_mode == RunMode::PerformLayout {
                compute_oof_layout(tree, id, &mut output);
            }
            output
        });
        (output.top_margin, output.bottom_margin, output.margins_can_collapse_through) = self.node(id).margins;
        output
    }
}

impl CacheTree for Tree {
    fn cache_get(&self, id: NodeId, inputs: &LayoutInput) -> Option<LayoutOutput> {
        self.node(id).cache.get(inputs)
    }

    fn cache_store(&mut self, id: NodeId, inputs: &LayoutInput, output: LayoutOutput) {
        let node = self.node_mut(id);
        if inputs.axis != RequestedAxis::Horizontal {
            node.margins = (output.top_margin, output.bottom_margin, output.margins_can_collapse_through);
        }
        node.cache.store(inputs, output);
    }

    fn cache_clear(&mut self, id: NodeId) {
        self.node_mut(id).cache.clear();
    }
}

impl LayoutContainingBlock for Tree {
    type OofItemStyle<'a> = &'a Style;

    fn get_oof_item_style(&self, id: NodeId) -> Self::OofItemStyle<'_> {
        &self.node(id).style
    }

    fn clear_hoisted_children(&mut self, id: NodeId) {
        self.node_mut(id).hoisted.clear();
    }

    fn add_hoisted_children(&mut self, id: NodeId, hoisted: &[NodeId]) {
        self.node_mut(id).hoisted.extend_from_slice(hoisted);
    }
}

impl LayoutFlexboxContainer for Tree {
    type FlexboxContainerStyle<'a> = &'a Style;
    type FlexboxItemStyle<'a> = &'a Style;

    fn get_flexbox_container_style(&self, id: NodeId) -> Self::FlexboxContainerStyle<'_> {
        &self.node(id).style
    }

    fn get_flexbox_child_style(&self, id: NodeId) -> Self::FlexboxItemStyle<'_> {
        &self.node(id).style
    }
}

impl LayoutGridContainer for Tree {
    type GridContainerStyle<'a> = &'a Style;
    type GridItemStyle<'a> = &'a Style;

    fn get_grid_container_style(&self, id: NodeId) -> Self::GridContainerStyle<'_> {
        &self.node(id).style
    }

    fn get_grid_child_style(&self, id: NodeId) -> Self::GridItemStyle<'_> {
        &self.node(id).style
    }
}

impl LayoutBlockContainer for Tree {
    type BlockContainerStyle<'a> = &'a Style;
    type BlockItemStyle<'a> = &'a Style;

    fn get_block_container_style(&self, id: NodeId) -> Self::BlockContainerStyle<'_> {
        &self.node(id).style
    }

    fn get_block_child_style(&self, id: NodeId) -> Self::BlockItemStyle<'_> {
        &self.node(id).style
    }
}

fn available(value: f32) -> AvailableSpace {
    if value.is_nan() {
        AvailableSpace::MaxContent
    } else if value < 0.0 {
        AvailableSpace::MinContent
    } else {
        AvailableSpace::Definite(value)
    }
}

fn known(value: f32) -> Option<f32> {
    (value.is_finite() && value >= 0.0).then_some(value)
}

#[unsafe(no_mangle)]
pub extern "C" fn sn_layout_tree_new() -> *mut Tree {
    alloc::boxed::Box::into_raw(alloc::boxed::Box::new(Tree::new()))
}

/// # Safety
/// `tree` must come from `sn_layout_tree_new` and not be used afterward.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn sn_layout_tree_free(tree: *mut Tree) {
    if !tree.is_null() {
        drop(unsafe { alloc::boxed::Box::from_raw(tree) });
    }
}

/// # Safety
/// `tree` must be a live tree.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn sn_layout_node_new(tree: *mut Tree) -> u32 {
    unsafe { &mut *tree }.create()
}

/// # Safety
/// `tree` must be a live tree.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn sn_layout_node_free(tree: *mut Tree, node: u32) {
    unsafe { &mut *tree }.remove(node);
}

/// # Safety
/// `tree` must be a live tree and `values` must point to `count` doubles.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn sn_layout_node_set_style(tree: *mut Tree, node: u32, values: *const f64, count: usize) {
    let values = if values.is_null() || count == 0 { &[][..] } else { unsafe { core::slice::from_raw_parts(values, count) } };
    unsafe { &mut *tree }.set_style(node, values);
}

/// # Safety
/// `tree` must be a live tree. A negative `tag` makes the node a container again.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn sn_layout_node_set_tag(tree: *mut Tree, node: u32, tag: i64) {
    unsafe { &mut *tree }.set_tag(node, u32::try_from(tag).ok());
}

/// # Safety
/// `tree` must be a live tree and `children` must point to `count` node ids.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn sn_layout_node_set_children(tree: *mut Tree, node: u32, children: *const u32, count: usize) {
    let children = if children.is_null() || count == 0 { &[][..] } else { unsafe { core::slice::from_raw_parts(children, count) } };
    unsafe { &mut *tree }.set_children(node, children);
}

/// # Safety
/// `tree` must be a live tree.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn sn_layout_node_mark_dirty(tree: *mut Tree, node: u32) {
    unsafe { &mut *tree }.mark_dirty(node as usize);
}

/// # Safety
/// `tree` must be a live tree, and `probe` must be safe to call with `context` until this returns.
#[unsafe(no_mangle)]
#[allow(clippy::too_many_arguments)]
pub unsafe extern "C" fn sn_layout_compute(
    tree: *mut Tree,
    node: u32,
    width: f32,
    height: f32,
    available_width: f32,
    available_height: f32,
    parent_width: f32,
    parent_height: f32,
    flags: u32,
    probe: SNProbe,
    context: *mut c_void,
) -> SNSize {
    unsafe { &mut *tree }.compute(
        node,
        Size { width: known(width), height: known(height) },
        Size { width: available(available_width), height: available(available_height) },
        Size { width: known(parent_width), height: known(parent_height) },
        flags & 1 != 0,
        flags & 2 != 0,
        flags & 4 != 0,
        flags & 8 != 0,
        flags & 16 != 0,
        probe,
        context,
    )
}

/// # Safety
/// `tree` must be a live tree.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn sn_layout_contain(
    tree: *mut Tree,
    node: u32,
    width: f32,
    available_width: f32,
    parent_width: f32,
    parent_height: f32,
    flags: u32,
) -> SNInline {
    unsafe { &mut *tree }.contain(
        node,
        known(width),
        available(available_width),
        Size { width: known(parent_width), height: known(parent_height) },
        flags & 1 != 0,
        flags & 8 != 0,
    )
}

/// # Safety
/// `tree` must be a live tree.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn sn_layout_node_frame(tree: *const Tree, node: u32) -> SNFrame {
    unsafe { &*tree }.frame(node)
}

unsafe extern "C" {
    fn malloc(size: usize) -> *mut u8;
    fn calloc(count: usize, size: usize) -> *mut u8;
    fn realloc(pointer: *mut u8, size: usize) -> *mut u8;
    fn free(pointer: *mut u8);
    fn aligned_alloc(alignment: usize, size: usize) -> *mut u8;
    fn abort() -> !;
}

struct System;

unsafe impl GlobalAlloc for System {
    unsafe fn alloc(&self, layout: Allocation) -> *mut u8 {
        if layout.align() <= 16 { unsafe { malloc(layout.size()) } } else { unsafe { aligned_alloc(layout.align(), layout.size()) } }
    }

    unsafe fn alloc_zeroed(&self, layout: Allocation) -> *mut u8 {
        if layout.align() <= 16 {
            unsafe { calloc(1, layout.size()) }
        } else {
            let pointer = unsafe { aligned_alloc(layout.align(), layout.size()) };
            if !pointer.is_null() {
                unsafe { core::ptr::write_bytes(pointer, 0, layout.size()) };
            }
            pointer
        }
    }

    unsafe fn dealloc(&self, pointer: *mut u8, _layout: Allocation) {
        unsafe { free(pointer) }
    }

    unsafe fn realloc(&self, pointer: *mut u8, layout: Allocation, size: usize) -> *mut u8 {
        if layout.align() <= 16 {
            unsafe { realloc(pointer, size) }
        } else {
            let next = unsafe { self.alloc(Allocation::from_size_align_unchecked(size, layout.align())) };
            if !next.is_null() {
                unsafe { core::ptr::copy_nonoverlapping(pointer, next, layout.size().min(size)) };
                unsafe { self.dealloc(pointer, layout) };
            }
            next
        }
    }
}

#[global_allocator]
static ALLOCATOR: System = System;

#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! {
    unsafe { abort() }
}
