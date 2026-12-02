#if __has_include(<libproc.h>)
#include <libproc.h>
#endif
#include <sys/resource.h>
#include <unistd.h>

#include <algorithm>
#include <array>
#include <cmath>
#include <cstdio>
#include <fstream>
#include <iostream>
#include <map>
#include <memory>
#include <sstream>
#include <string>
#include <vector>

#ifdef WITH_YOGA
#include <yoga/Yoga.h>
#endif

#ifdef WITH_TAFFY
extern "C" {
#include "sveltenative_layout.h"
}
#else
struct SNSize {
  float width, height, baseline;
};
#endif

struct Spec {
  int id = 0;
  int parent = 0;
  bool isText = false;
  std::vector<double> style;
  std::string text;
};

struct Fixture {
  std::string name;
  float width = 0;
  float height = -1;
  bool isRightToLeft = false;
  std::vector<Spec> nodes;
  std::map<int, std::vector<float>> expected;
};

struct Rect {
  float x, y, width, height;
};

static std::vector<std::string> wordsOf(const std::string &text) {
  std::vector<std::string> words;
  std::istringstream stream(text);
  std::string word;
  while (stream >> word) words.push_back(word);
  return words;
}

static SNSize measureText(const std::string &text, float width) {
  auto words = wordsOf(text);
  if (words.empty()) return {0, 0, NAN};
  if (std::isnan(width)) {
    float total = -10;
    for (auto &word : words) total += 10 * (word.size() + 1);
    return {total, 10, 8};
  }
  float widest = 0, line = -10;
  int lines = 1;
  for (auto &word : words) {
    float next = line + 10 * (word.size() + 1);
    if (line >= 0 && next > width + 0.01f) {
      widest = std::max(widest, line);
      line = 10.0f * word.size();
      lines++;
    } else {
      line = next;
    }
  }
  widest = std::max(widest, line);
  return {widest, 10.0f * lines, 8};
}

static uint64_t instructions() {
#if __has_include(<libproc.h>)
  rusage_info_v6 info;
  proc_pid_rusage(getpid(), RUSAGE_INFO_V6, reinterpret_cast<rusage_info_t *>(&info));
  return info.ri_instructions;
#else
  return 0;
#endif
}

struct Engine {
  virtual ~Engine() = default;
  virtual void build(const std::vector<Spec> &nodes) = 0;
  virtual void compute(float width, float height) = 0;
  virtual Rect frame(int id) = 0;
  virtual void setText(int id, const std::string &text) = 0;
  virtual void dirtyAll() = 0;
};

#ifdef WITH_TAFFY
struct Taffy : Engine {
  SNLayoutTree *tree = sn_layout_tree_new();
  std::map<int, uint32_t> handles;
  std::map<int, int> parents;
  std::vector<std::string> texts;
  std::vector<std::array<float, 4>> insets;
  std::vector<uint32_t> leaves;
  uint32_t root = 0;

  static std::array<float, 4> insetOf(const std::vector<double> &style) {
    std::array<float, 4> inset{0, 0, 0, 0};
    for (size_t index = 0; index + 2 < style.size();) {
      int tag = int(style[index]);
      if (tag >= 29 && tag <= 36 && style[index + 1] == 1) inset[(tag - 29) % 4] += float(style[index + 2]);
      if (tag == 1 || tag == 2 || tag == 3 || tag == 4 || tag == 5 || tag == 6 || tag == 7 || (tag >= 8 && tag <= 15) || tag == 17 || tag == 18 || tag == 47) index += 2;
      else if (tag >= 16 && tag <= 42) index += 3;
      else break;
    }
    return inset;
  }

  ~Taffy() override { sn_layout_tree_free(tree); }

  static SNSize probe(void *context, uint32_t tag, float width, float, bool) {
    auto *self = static_cast<Taffy *>(context);
    const auto &text = self->texts[tag];
    const auto &inset = self->insets[tag];
    float horizontal = inset[1] + inset[3];
    SNSize size;
    if (width == 0) {
      float widest = 0;
      for (auto &word : wordsOf(text)) widest = std::max(widest, 10.0f * word.size());
      size = measureText(text, widest);
    } else {
      size = measureText(text, std::isnan(width) ? NAN : std::max(width - horizontal, 0.0f));
    }
    return {size.width + horizontal, size.height + inset[0] + inset[2], size.baseline + inset[0]};
  }

  void build(const std::vector<Spec> &nodes) override {
    std::map<int, std::vector<uint32_t>> children;
    for (auto &spec : nodes) {
      uint32_t handle = sn_layout_node_new(tree);
      handles[spec.id] = handle;
      parents[spec.id] = spec.parent;
      sn_layout_node_set_style(tree, handle, spec.style.data(), spec.style.size());
      if (spec.isText) {
        sn_layout_node_set_tag(tree, handle, texts.size());
        texts.push_back(spec.text);
        insets.push_back(insetOf(spec.style));
        leaves.push_back(handle);
      } else {
        sn_layout_node_set_tag(tree, handle, -1);
      }
      if (spec.parent == 0) root = handle;
      else children[spec.parent].push_back(handle);
    }
    for (auto &[id, list] : children) sn_layout_node_set_children(tree, handles[id], list.data(), list.size());
  }

  void compute(float width, float height) override {
    float available = height < 0 ? NAN : height;
    sn_layout_compute(tree, root, NAN, NAN, width, available, width, available, SNLayoutStretches | SNLayoutPerform, probe, this);
  }

  Rect frame(int id) override {
    SNFrame own = sn_layout_node_frame(tree, handles[id]);
    Rect rect{own.x, own.y, own.width, own.height};
    for (int parent = parents[id]; parent != 0; parent = parents[parent]) {
      if (parents[parent] == 0) break;
      SNFrame outer = sn_layout_node_frame(tree, handles[parent]);
      rect.x += outer.x;
      rect.y += outer.y;
    }
    if (parents[id] == 0) rect.x = rect.y = 0;
    return rect;
  }

  void setText(int id, const std::string &text) override {
    sn_layout_node_set_tag(tree, handles[id], texts.size());
    insets.push_back({0, 0, 0, 0});
    texts.push_back(text);
    sn_layout_node_mark_dirty(tree, handles[id]);
  }

  void dirtyAll() override {
    for (auto leaf : leaves) sn_layout_node_mark_dirty(tree, leaf);
  }
};

#endif

#ifdef WITH_YOGA
struct Yoga : Engine {
  YGConfigRef config = YGConfigNew();
  std::map<int, YGNodeRef> handles;
  std::map<int, int> parents;
  std::vector<std::unique_ptr<std::string>> texts;
  std::vector<YGNodeRef> leaves;
  YGNodeRef root = nullptr;

  Yoga() {
    YGConfigSetPointScaleFactor(config, 0);
    YGConfigSetUseWebDefaults(config, true);
  }

  ~Yoga() override {
    if (root != nullptr) YGNodeFreeRecursive(root);
    YGConfigFree(config);
  }

  static YGSize measure(YGNodeConstRef node, float width, YGMeasureMode widthMode, float, YGMeasureMode) {
    const auto &text = *static_cast<std::string *>(YGNodeGetContext(node));
    SNSize size = measureText(text, widthMode == YGMeasureModeUndefined ? NAN : width);
    if (widthMode == YGMeasureModeExactly) size.width = width;
    return {size.width, size.height};
  }

  static void length(double unit, double value, auto points, auto percent, auto automatic) {
    if (unit == 1) points(float(value));
    else if (unit == 2) percent(float(value * 100));
    else if (unit == 0) automatic();
  }

  static YGAlign align(double value, YGAlign fallback) {
    switch (int(value)) {
      case 1: case 3: return YGAlignFlexStart;
      case 2: case 4: return YGAlignFlexEnd;
      case 5: return YGAlignCenter;
      case 6: return YGAlignBaseline;
      case 7: return YGAlignStretch;
      default: return fallback;
    }
  }

  static YGAlign content(double value) {
    switch (int(value)) {
      case 1: case 3: return YGAlignFlexStart;
      case 2: case 4: return YGAlignFlexEnd;
      case 5: return YGAlignCenter;
      case 7: return YGAlignSpaceBetween;
      case 8: return YGAlignSpaceEvenly;
      case 9: return YGAlignSpaceAround;
      default: return YGAlignStretch;
    }
  }

  static YGJustify justify(double value) {
    switch (int(value)) {
      case 2: case 4: return YGJustifyFlexEnd;
      case 5: return YGJustifyCenter;
      case 7: return YGJustifySpaceBetween;
      case 8: return YGJustifySpaceEvenly;
      case 9: return YGJustifySpaceAround;
      default: return YGJustifyFlexStart;
    }
  }

  void apply(YGNodeRef node, const std::vector<double> &style) {
    static const YGEdge edges[4] = {YGEdgeTop, YGEdgeStart, YGEdgeBottom, YGEdgeEnd};
    bool isFlex = false;
    YGNodeStyleSetFlexDirection(node, YGFlexDirectionColumn);
    YGNodeStyleSetAlignItems(node, YGAlignStretch);
    YGNodeStyleSetFlexShrink(node, 1);
    size_t index = 0;
    auto next = [&]() { return index < style.size() ? style[index++] : 0.0; };
    while (index < style.size()) {
      int tag = int(next());
      if (tag == 1) {
        int display = int(next());
        isFlex = display == 1;
        if (display == 3) YGNodeStyleSetDisplay(node, YGDisplayNone);
        if (isFlex) YGNodeStyleSetFlexDirection(node, YGFlexDirectionRow);
      } else if (tag == 2) {
        int position = int(next());
        YGNodeStyleSetPositionType(node, position == 2 ? YGPositionTypeAbsolute : position == 1 ? YGPositionTypeRelative : YGPositionTypeStatic);
      } else if (tag == 3) {
        YGNodeStyleSetBoxSizing(node, next() == 1 ? YGBoxSizingContentBox : YGBoxSizingBorderBox);
      } else if (tag == 4 || tag == 5) {
        if (next() != 0) YGNodeStyleSetOverflow(node, YGOverflowHidden);
      } else if (tag == 6) {
        static const YGFlexDirection directions[4] = {YGFlexDirectionRow, YGFlexDirectionColumn, YGFlexDirectionRowReverse, YGFlexDirectionColumnReverse};
        YGNodeStyleSetFlexDirection(node, directions[std::clamp(int(next()), 0, 3)]);
      } else if (tag == 7) {
        int wrap = int(next());
        YGNodeStyleSetFlexWrap(node, wrap == 1 ? YGWrapWrap : wrap == 2 ? YGWrapWrapReverse : YGWrapNoWrap);
      } else if (tag == 8) {
        YGNodeStyleSetJustifyContent(node, justify(next()));
      } else if (tag == 9) {
        YGNodeStyleSetAlignContent(node, content(next()));
      } else if (tag == 10) {
        YGNodeStyleSetAlignItems(node, align(next(), YGAlignStretch));
      } else if (tag == 11) {
        YGNodeStyleSetAlignSelf(node, align(next(), YGAlignAuto));
      } else if (tag == 12 || tag == 13) {
        next();
      } else if (tag == 14) {
        YGNodeStyleSetFlexGrow(node, float(next()));
      } else if (tag == 15) {
        YGNodeStyleSetFlexShrink(node, float(next()));
      } else if (tag == 16) {
        double unit = next(), value = next();
        length(unit, value, [&](float v) { YGNodeStyleSetFlexBasis(node, v); }, [&](float v) { YGNodeStyleSetFlexBasisPercent(node, v); }, [&] { YGNodeStyleSetFlexBasisAuto(node); });
      } else if (tag == 17) {
        next();
      } else if (tag == 18) {
        double ratio = next();
        if (ratio > 0) YGNodeStyleSetAspectRatio(node, float(ratio));
      } else if (tag == 19 || tag == 20) {
        double unit = next(), value = next();
        if (tag == 19) length(unit, value, [&](float v) { YGNodeStyleSetWidth(node, v); }, [&](float v) { YGNodeStyleSetWidthPercent(node, v); }, [&] { YGNodeStyleSetWidthAuto(node); });
        else length(unit, value, [&](float v) { YGNodeStyleSetHeight(node, v); }, [&](float v) { YGNodeStyleSetHeightPercent(node, v); }, [&] { YGNodeStyleSetHeightAuto(node); });
      } else if (tag >= 21 && tag <= 24) {
        double unit = next(), value = next();
        auto none = [] {};
        if (tag == 21) length(unit, value, [&](float v) { YGNodeStyleSetMinWidth(node, v); }, [&](float v) { YGNodeStyleSetMinWidthPercent(node, v); }, none);
        if (tag == 22) length(unit, value, [&](float v) { YGNodeStyleSetMinHeight(node, v); }, [&](float v) { YGNodeStyleSetMinHeightPercent(node, v); }, none);
        if (tag == 23) length(unit, value, [&](float v) { YGNodeStyleSetMaxWidth(node, v); }, [&](float v) { YGNodeStyleSetMaxWidthPercent(node, v); }, none);
        if (tag == 24) length(unit, value, [&](float v) { YGNodeStyleSetMaxHeight(node, v); }, [&](float v) { YGNodeStyleSetMaxHeightPercent(node, v); }, none);
      } else if (tag >= 25 && tag <= 40) {
        double unit = next(), value = next();
        YGEdge edge = edges[(tag - 25) % 4];
        if (tag < 29) length(unit, value, [&](float v) { YGNodeStyleSetMargin(node, edge, v); }, [&](float v) { YGNodeStyleSetMarginPercent(node, edge, v); }, [&] { YGNodeStyleSetMarginAuto(node, edge); });
        else if (tag < 33) length(unit, value, [&](float v) { YGNodeStyleSetPadding(node, edge, v); }, [&](float v) { YGNodeStyleSetPaddingPercent(node, edge, v); }, [] {});
        else if (tag < 37) YGNodeStyleSetBorder(node, edge, float(value));
        else length(unit, value, [&](float v) { YGNodeStyleSetPosition(node, edge, v); }, [&](float v) { YGNodeStyleSetPositionPercent(node, edge, v); }, [] {});
      } else if (tag == 41 || tag == 42) {
        double unit = next(), value = next();
        if (unit == 1) YGNodeStyleSetGap(node, tag == 41 ? YGGutterRow : YGGutterColumn, float(value));
      } else if (tag == 43 || tag == 44) {
        int count = int(next());
        for (int item = 0; item < count; item++) {
          if (next() == 0) {
            for (int part = 0; part < 4; part++) next();
          } else {
            next();
            int tracks = int(next());
            for (int part = 0; part < tracks * 4; part++) next();
          }
        }
      } else if (tag == 45 || tag == 46) {
        int count = int(next());
        for (int part = 0; part < count * 4; part++) next();
      } else if (tag == 47) {
        next();
      } else if (tag >= 48 && tag <= 51) {
        next();
        next();
      } else {
        break;
      }
    }
  }

  void build(const std::vector<Spec> &nodes) override {
    std::map<int, int> counts;
    for (auto &spec : nodes) {
      YGNodeRef node = YGNodeNewWithConfig(config);
      handles[spec.id] = node;
      parents[spec.id] = spec.parent;
      apply(node, spec.style);
      if (spec.isText) {
        texts.push_back(std::make_unique<std::string>(spec.text));
        YGNodeSetContext(node, texts.back().get());
        YGNodeSetMeasureFunc(node, measure);
        YGNodeSetBaselineFunc(node, [](YGNodeConstRef self, float, float) { return 8 + YGNodeLayoutGetPadding(const_cast<YGNodeRef>(self), YGEdgeTop); });
        leaves.push_back(node);
      }
      if (spec.parent == 0) root = node;
      else YGNodeInsertChild(handles[spec.parent], node, counts[spec.parent]++);
    }
  }

  void compute(float width, float height) override {
    YGNodeCalculateLayout(root, width, height < 0 ? YGUndefined : height, YGDirectionLTR);
  }

  Rect frame(int id) override {
    YGNodeRef node = handles[id];
    Rect rect{YGNodeLayoutGetLeft(node), YGNodeLayoutGetTop(node), YGNodeLayoutGetWidth(node), YGNodeLayoutGetHeight(node)};
    for (int parent = parents[id]; parent != 0 && parents[parent] != 0; parent = parents[parent]) {
      rect.x += YGNodeLayoutGetLeft(handles[parent]);
      rect.y += YGNodeLayoutGetTop(handles[parent]);
    }
    if (parents[id] == 0) rect.x = rect.y = 0;
    return rect;
  }

  void setText(int id, const std::string &text) override {
    texts.push_back(std::make_unique<std::string>(text));
    YGNodeSetContext(handles[id], texts.back().get());
    YGNodeMarkDirty(handles[id]);
  }

  void dirtyAll() override {
    for (auto leaf : leaves) YGNodeMarkDirty(leaf);
  }
};

#endif

static std::unique_ptr<Engine> make(const std::string &name) {
#ifdef WITH_TAFFY
  if (name == "taffy") return std::make_unique<Taffy>();
#endif
#ifdef WITH_YOGA
  if (name == "yoga") return std::make_unique<Yoga>();
#endif
  return nullptr;
}

static std::vector<Fixture> readFixtures(const char *path) {
  std::ifstream input(path);
  std::vector<Fixture> fixtures;
  std::string line;
  while (std::getline(input, line)) {
    std::istringstream stream(line);
    std::string kind;
    stream >> kind;
    if (kind == "fixture") {
      Fixture fixture;
      int rtl = 0;
      stream >> fixture.width >> fixture.height >> rtl;
      fixture.isRightToLeft = rtl == 1;
      std::getline(stream >> std::ws, fixture.name);
      fixtures.push_back(fixture);
    } else if (kind == "node") {
      Spec spec;
      int isText = 0;
      size_t count = 0;
      stream >> spec.id >> spec.parent >> isText >> count;
      spec.isText = isText == 1;
      spec.style.resize(count);
      for (auto &value : spec.style) stream >> value;
      std::getline(stream >> std::ws, spec.text);
      fixtures.back().nodes.push_back(spec);
    } else if (kind == "expect") {
      int id = 0;
      std::vector<float> frame(4);
      stream >> id >> frame[0] >> frame[1] >> frame[2] >> frame[3];
      fixtures.back().expected[id] = frame;
    }
  }
  return fixtures;
}

static void correctness(const std::string &name, const std::vector<Fixture> &fixtures) {
  for (auto &fixture : fixtures) {
    auto engine = make(name);
    engine->build(fixture.nodes);
    engine->compute(fixture.width, fixture.height);
    int mismatches = 0;
    float root = engine->frame(fixture.nodes.front().id).width;
    for (auto &[id, expected] : fixture.expected) {
      Rect frame = engine->frame(id);
      if (fixture.isRightToLeft) frame.x = root - frame.x - frame.width;
      float actual[4] = {frame.x, frame.y, frame.width, frame.height};
      for (int part = 0; part < 4; part++) {
        if (std::fabs(actual[part] - expected[part]) > 0.5f) {
          mismatches++;
          break;
        }
      }
    }
    std::printf("{\"engine\":\"%s\",\"fixture\":\"%s\",\"nodes\":%zu,\"mismatches\":%d}\n", name.c_str(), fixture.name.c_str(),
                fixture.expected.size(), mismatches);
  }
}

static std::vector<Spec> scenario(int rows) {
  std::vector<Spec> nodes;
  int next = 0;
  auto add = [&](int parent, std::vector<double> style, const std::string &text = "") {
    nodes.push_back({++next, parent, !text.empty(), std::move(style), text});
    return next;
  };
  int list = add(0, {1, 1, 6, 1, 29, 1, 16, 30, 1, 16, 31, 1, 16, 32, 1, 16, 41, 1, 8, 42, 1, 8});
  for (int row = 0; row < rows; row++) {
    int item = add(list, {1, 1, 10, 5, 29, 1, 8, 30, 1, 8, 31, 1, 8, 32, 1, 8, 41, 1, 8, 42, 1, 8});
    add(item, {}, "Row " + std::to_string(row));
    int body = add(item, {1, 1, 6, 1, 14, 1, 15, 1, 16, 2, 0});
    add(body, {}, "A title that wraps when the row is narrow");
    add(body, {}, "Some supporting text under the title for row " + std::to_string(row));
    add(item, {19, 1, 40, 20, 1, 40});
  }
  return nodes;
}

static uint64_t median(std::vector<uint64_t> values) {
  std::sort(values.begin(), values.end());
  return values[values.size() / 2];
}

static void performance(const std::string &name, int rows) {
  auto nodes = scenario(rows);
  int target = 0;
  for (auto &spec : nodes)
    if (spec.isText) target = spec.id;
  std::vector<uint64_t> cold, warm, single, full;
  for (int run = 0; run < 7; run++) {
    auto engine = make(name);
    engine->build(nodes);
    uint64_t start = instructions();
    engine->compute(390, -1);
    cold.push_back(instructions() - start);
    start = instructions();
    engine->compute(390, -1);
    warm.push_back(instructions() - start);
    engine->setText(target, "A changed line of text that is longer than before");
    start = instructions();
    engine->compute(390, -1);
    single.push_back(instructions() - start);
    engine->dirtyAll();
    start = instructions();
    engine->compute(390, -1);
    full.push_back(instructions() - start);
  }
  std::printf("{\"engine\":\"%s\",\"rows\":%d,\"nodes\":%zu,\"cold\":%llu,\"warm\":%llu,\"single\":%llu,\"full\":%llu}\n", name.c_str(),
              rows, nodes.size(), median(cold), median(warm), median(single), median(full));
}

int main(int argc, char **argv) {
  if (argc < 2) return 1;
  auto fixtures = readFixtures(argv[1]);
  for (std::string name : {"taffy", "yoga"}) {
    if (make(name) == nullptr) continue;
    correctness(name, fixtures);
    performance(name, 300);
  }
  return 0;
}
