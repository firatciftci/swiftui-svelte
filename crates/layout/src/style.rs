use alloc::string::String;
use alloc::vec::Vec;
use taffy::prelude::*;
use taffy::geometry::MinMax;
use taffy::style::{
    AlignContent, AlignItems, BoxSizing, Direction, GridTemplateComponent, GridTemplateRepetition, MaxTrackSizingFunction,
    MinTrackSizingFunction, Overflow, RepetitionCount,
};

pub const DISPLAY: u32 = 1;
pub const POSITION: u32 = 2;
pub const BOX_SIZING: u32 = 3;
pub const OVERFLOW_X: u32 = 4;
pub const OVERFLOW_Y: u32 = 5;
pub const FLEX_DIRECTION: u32 = 6;
pub const FLEX_WRAP: u32 = 7;
pub const JUSTIFY_CONTENT: u32 = 8;
pub const ALIGN_CONTENT: u32 = 9;
pub const ALIGN_ITEMS: u32 = 10;
pub const ALIGN_SELF: u32 = 11;
pub const JUSTIFY_ITEMS: u32 = 12;
pub const JUSTIFY_SELF: u32 = 13;
pub const FLEX_GROW: u32 = 14;
pub const FLEX_SHRINK: u32 = 15;
pub const FLEX_BASIS: u32 = 16;
pub const ORDER: u32 = 17;
pub const ASPECT_RATIO: u32 = 18;
pub const WIDTH: u32 = 19;
pub const HEIGHT: u32 = 20;
pub const MIN_WIDTH: u32 = 21;
pub const MIN_HEIGHT: u32 = 22;
pub const MAX_WIDTH: u32 = 23;
pub const MAX_HEIGHT: u32 = 24;
pub const MARGIN: u32 = 25;
pub const PADDING: u32 = 29;
pub const BORDER: u32 = 33;
pub const INSET: u32 = 37;
pub const ROW_GAP: u32 = 41;
pub const COLUMN_GAP: u32 = 42;
pub const GRID_TEMPLATE_ROWS: u32 = 43;
pub const GRID_TEMPLATE_COLUMNS: u32 = 44;
pub const GRID_AUTO_ROWS: u32 = 45;
pub const GRID_AUTO_COLUMNS: u32 = 46;
pub const GRID_AUTO_FLOW: u32 = 47;
pub const GRID_ROW_START: u32 = 48;
pub const GRID_ROW_END: u32 = 49;
pub const GRID_COLUMN_START: u32 = 50;
pub const GRID_COLUMN_END: u32 = 51;

const UNIT_LENGTH: u32 = 1;
const UNIT_PERCENT: u32 = 2;
const UNIT_MIN_CONTENT: u32 = 3;
const UNIT_MAX_CONTENT: u32 = 4;
const UNIT_FIT_CONTENT: u32 = 5;
const UNIT_STRETCH: u32 = 6;
const UNIT_FR: u32 = 5;
const UNIT_FIT_CONTENT_LENGTH: u32 = 6;
const UNIT_FIT_CONTENT_PERCENT: u32 = 7;

pub struct Decoded {
    pub style: Style,
    pub order: i32,
}

struct Reader<'a> {
    values: &'a [f64],
    index: usize,
}

impl Reader<'_> {
    fn next(&mut self) -> Option<f64> {
        let value = self.values.get(self.index).copied();
        self.index += 1;
        value
    }

    fn float(&mut self) -> Option<f32> {
        self.next().map(|value| value as f32)
    }

    fn tag(&mut self) -> Option<u32> {
        self.next().map(|value| value as u32)
    }

    fn count(&mut self, width: usize) -> Option<usize> {
        let count = self.tag()? as usize;
        let remaining = self.values.len().saturating_sub(self.index);
        (count.saturating_mul(width) <= remaining).then_some(count)
    }

    fn dimension(&mut self) -> Option<Dimension> {
        let unit = self.tag()?;
        let value = self.float()?;
        Some(match unit {
            UNIT_LENGTH => Dimension::length(value),
            UNIT_PERCENT => Dimension::percent(value),
            UNIT_MIN_CONTENT => Dimension::min_content(),
            UNIT_MAX_CONTENT => Dimension::max_content(),
            UNIT_FIT_CONTENT => Dimension::fit_content(),
            UNIT_STRETCH => Dimension::stretch(),
            _ => Dimension::auto(),
        })
    }

    fn length_percentage_auto(&mut self) -> Option<LengthPercentageAuto> {
        let unit = self.tag()?;
        let value = self.float()?;
        Some(match unit {
            UNIT_LENGTH => LengthPercentageAuto::length(value),
            UNIT_PERCENT => LengthPercentageAuto::percent(value),
            _ => LengthPercentageAuto::auto(),
        })
    }

    fn length_percentage(&mut self) -> Option<LengthPercentage> {
        let unit = self.tag()?;
        let value = self.float()?;
        Some(match unit {
            UNIT_PERCENT => LengthPercentage::percent(value),
            _ => LengthPercentage::length(value),
        })
    }

    fn track(&mut self) -> Option<TrackSizingFunction> {
        let min_unit = self.tag()?;
        let min_value = self.float()?;
        let max_unit = self.tag()?;
        let max_value = self.float()?;
        let min = match min_unit {
            UNIT_LENGTH => MinTrackSizingFunction::length(min_value),
            UNIT_PERCENT => MinTrackSizingFunction::percent(min_value),
            UNIT_MIN_CONTENT => MinTrackSizingFunction::min_content(),
            UNIT_MAX_CONTENT => MinTrackSizingFunction::max_content(),
            _ => MinTrackSizingFunction::auto(),
        };
        let max = match max_unit {
            UNIT_LENGTH => MaxTrackSizingFunction::length(max_value),
            UNIT_PERCENT => MaxTrackSizingFunction::percent(max_value),
            UNIT_MIN_CONTENT => MaxTrackSizingFunction::min_content(),
            UNIT_MAX_CONTENT => MaxTrackSizingFunction::max_content(),
            UNIT_FR => MaxTrackSizingFunction::fr(max_value),
            UNIT_FIT_CONTENT_LENGTH => MaxTrackSizingFunction::fit_content_px(max_value),
            UNIT_FIT_CONTENT_PERCENT => MaxTrackSizingFunction::fit_content_percent(max_value),
            _ => MaxTrackSizingFunction::auto(),
        };
        Some(MinMax { min, max })
    }

    fn template(&mut self) -> Option<Vec<GridTemplateComponent<String>>> {
        let count = self.count(3)?;
        let mut components = Vec::with_capacity(count);
        for _ in 0..count {
            if self.tag()? == 0 {
                components.push(GridTemplateComponent::Single(self.track()?));
                continue;
            }
            let repetition = self.next()?;
            let size = self.count(4)?;
            let mut tracks = Vec::with_capacity(size);
            for _ in 0..size {
                tracks.push(self.track()?);
            }
            let count = if repetition == -1.0 {
                RepetitionCount::AutoFill
            } else if repetition == -2.0 {
                RepetitionCount::AutoFit
            } else {
                RepetitionCount::Count(repetition.clamp(1.0, f64::from(u16::MAX)) as u16)
            };
            components.push(GridTemplateComponent::Repeat(GridTemplateRepetition {
                count,
                tracks,
                line_names: Vec::new(),
            }));
        }
        Some(components)
    }

    fn tracks(&mut self) -> Option<Vec<TrackSizingFunction>> {
        let count = self.count(4)?;
        let mut tracks = Vec::with_capacity(count);
        for _ in 0..count {
            tracks.push(self.track()?);
        }
        Some(tracks)
    }

    fn placement(&mut self) -> Option<GridPlacement<String>> {
        let kind = self.tag()?;
        let value = self.next()?;
        Some(match kind {
            1 if value != 0.0 => GridPlacement::Line((value.clamp(-32767.0, 32767.0) as i16).into()),
            2 => GridPlacement::Span(value.clamp(1.0, f64::from(u16::MAX)) as u16),
            _ => GridPlacement::Auto,
        })
    }
}

fn content_alignment(value: u32) -> AlignContent {
    match value {
        1 => AlignContent::START,
        2 => AlignContent::END,
        3 => AlignContent::FLEX_START,
        4 => AlignContent::FLEX_END,
        5 => AlignContent::CENTER,
        6 => AlignContent::STRETCH,
        7 => AlignContent::SPACE_BETWEEN,
        8 => AlignContent::SPACE_EVENLY,
        9 => AlignContent::SPACE_AROUND,
        _ => AlignContent::NORMAL,
    }
}

fn item_alignment(value: u32) -> Option<AlignItems> {
    match value {
        1 => Some(AlignItems::START),
        2 => Some(AlignItems::END),
        3 => Some(AlignItems::FLEX_START),
        4 => Some(AlignItems::FLEX_END),
        5 => Some(AlignItems::CENTER),
        6 => Some(AlignItems::BASELINE),
        7 => Some(AlignItems::STRETCH),
        _ => None,
    }
}

fn overflow(value: u32) -> Overflow {
    match value {
        1 => Overflow::Clip,
        2 => Overflow::Hidden,
        3 => Overflow::Scroll,
        _ => Overflow::Visible,
    }
}

fn edges<T: Copy>(values: [T; 4], is_rtl: bool) -> Rect<T> {
    let [top, start, bottom, end] = values;
    if is_rtl {
        Rect { top, bottom, left: end, right: start }
    } else {
        Rect { top, bottom, left: start, right: end }
    }
}

pub fn decode(values: &[f64], is_rtl: bool) -> Decoded {
    let mut style = Style {
        display: Display::Block,
        direction: if is_rtl { Direction::Rtl } else { Direction::Ltr },
        scrollbar_width: 0.0,
        ..Style::DEFAULT
    };
    let mut order = 0;
    let mut margin = [LengthPercentageAuto::length(0.0); 4];
    let mut padding = [LengthPercentage::length(0.0); 4];
    let mut border = [LengthPercentage::length(0.0); 4];
    let mut inset = [LengthPercentageAuto::auto(); 4];
    let mut reader = Reader { values, index: 0 };
    while let Some(tag) = reader.tag() {
        let parsed = match tag {
            DISPLAY => reader.tag().map(|value| {
                style.display = match value {
                    1 => Display::Flex,
                    2 => Display::Grid,
                    3 => Display::None,
                    _ => Display::Block,
                };
            }),
            POSITION => reader.tag().map(|value| {
                style.position = match value {
                    1 => Position::Relative,
                    2 => Position::Absolute,
                    _ => Position::Static,
                };
            }),
            BOX_SIZING => reader.tag().map(|value| {
                style.box_sizing = if value == 1 { BoxSizing::ContentBox } else { BoxSizing::BorderBox };
            }),
            OVERFLOW_X => reader.tag().map(|value| style.overflow.x = overflow(value)),
            OVERFLOW_Y => reader.tag().map(|value| style.overflow.y = overflow(value)),
            FLEX_DIRECTION => reader.tag().map(|value| {
                style.flex_direction = match value {
                    1 => FlexDirection::Column,
                    2 => FlexDirection::RowReverse,
                    3 => FlexDirection::ColumnReverse,
                    _ => FlexDirection::Row,
                };
            }),
            FLEX_WRAP => reader.tag().map(|value| {
                style.flex_wrap = match value {
                    1 => FlexWrap::Wrap,
                    2 => FlexWrap::WrapReverse,
                    _ => FlexWrap::NoWrap,
                };
            }),
            JUSTIFY_CONTENT => reader.tag().map(|value| style.justify_content = content_alignment(value)),
            ALIGN_CONTENT => reader.tag().map(|value| style.align_content = content_alignment(value)),
            ALIGN_ITEMS => reader.tag().map(|value| style.align_items = item_alignment(value).unwrap_or(AlignItems::NORMAL)),
            ALIGN_SELF => reader.tag().map(|value| style.align_self = item_alignment(value)),
            JUSTIFY_ITEMS => {
                reader.tag().map(|value| style.justify_items = item_alignment(value).unwrap_or(AlignItems::NORMAL))
            }
            JUSTIFY_SELF => reader.tag().map(|value| style.justify_self = item_alignment(value)),
            FLEX_GROW => reader.float().map(|value| style.flex_grow = value.max(0.0)),
            FLEX_SHRINK => reader.float().map(|value| style.flex_shrink = value.max(0.0)),
            FLEX_BASIS => reader.dimension().map(|value| style.flex_basis = value),
            ORDER => reader.next().map(|value| order = value.clamp(f64::from(i32::MIN), f64::from(i32::MAX)) as i32),
            ASPECT_RATIO => reader.float().map(|value| style.aspect_ratio = (value > 0.0).then_some(value)),
            WIDTH => reader.dimension().map(|value| style.size.width = value),
            HEIGHT => reader.dimension().map(|value| style.size.height = value),
            MIN_WIDTH => reader.length_percentage_auto().map(|value| style.min_size.width = value),
            MIN_HEIGHT => reader.length_percentage_auto().map(|value| style.min_size.height = value),
            MAX_WIDTH => reader.length_percentage_auto().map(|value| style.max_size.width = value),
            MAX_HEIGHT => reader.length_percentage_auto().map(|value| style.max_size.height = value),
            tag if (MARGIN..MARGIN + 4).contains(&tag) => {
                reader.length_percentage_auto().map(|value| margin[(tag - MARGIN) as usize] = value)
            }
            tag if (PADDING..PADDING + 4).contains(&tag) => {
                reader.length_percentage().map(|value| padding[(tag - PADDING) as usize] = value)
            }
            tag if (BORDER..BORDER + 4).contains(&tag) => {
                reader.length_percentage().map(|value| border[(tag - BORDER) as usize] = value)
            }
            tag if (INSET..INSET + 4).contains(&tag) => {
                reader.length_percentage_auto().map(|value| inset[(tag - INSET) as usize] = value)
            }
            ROW_GAP => reader.length_percentage().map(|value| style.gap.height = value),
            COLUMN_GAP => reader.length_percentage().map(|value| style.gap.width = value),
            GRID_TEMPLATE_ROWS => reader.template().map(|value| style.grid_template_rows = value),
            GRID_TEMPLATE_COLUMNS => reader.template().map(|value| style.grid_template_columns = value),
            GRID_AUTO_ROWS => reader.tracks().map(|value| style.grid_auto_rows = value),
            GRID_AUTO_COLUMNS => reader.tracks().map(|value| style.grid_auto_columns = value),
            GRID_AUTO_FLOW => reader.tag().map(|value| {
                style.grid_auto_flow = match value {
                    1 => GridAutoFlow::Column,
                    2 => GridAutoFlow::RowDense,
                    3 => GridAutoFlow::ColumnDense,
                    _ => GridAutoFlow::Row,
                };
            }),
            GRID_ROW_START => reader.placement().map(|value| style.grid_row.start = value),
            GRID_ROW_END => reader.placement().map(|value| style.grid_row.end = value),
            GRID_COLUMN_START => reader.placement().map(|value| style.grid_column.start = value),
            GRID_COLUMN_END => reader.placement().map(|value| style.grid_column.end = value),
            _ => None,
        };
        if parsed.is_none() {
            break;
        }
    }
    style.margin = edges(margin, is_rtl);
    style.padding = edges(padding, is_rtl);
    style.border = edges(border, is_rtl);
    style.inset = edges(inset, is_rtl);
    Decoded { style, order }
}
