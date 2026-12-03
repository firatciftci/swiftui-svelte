#ifndef SVELTENATIVE_LAYOUT_H
#define SVELTENATIVE_LAYOUT_H

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

typedef struct SNLayoutTree SNLayoutTree;

typedef struct {
  float width;
  float height;
  float baseline;
  float top_positive;
  float top_negative;
  float bottom_positive;
  float bottom_negative;
} SNSize;

typedef struct {
  float size;
  float insets;
} SNInline;

typedef struct {
  float x;
  float y;
  float width;
  float height;
} SNFrame;

typedef SNSize (*SNProbe)(void *context, uint32_t tag, float width, float height, bool baseline);

SNLayoutTree *sn_layout_tree_new(void);
void sn_layout_tree_free(SNLayoutTree *tree);
uint32_t sn_layout_node_new(SNLayoutTree *tree);
void sn_layout_node_free(SNLayoutTree *tree, uint32_t node);
void sn_layout_node_set_style(SNLayoutTree *tree, uint32_t node, const double *values, size_t count);
void sn_layout_node_set_tag(SNLayoutTree *tree, uint32_t node, int64_t tag);
void sn_layout_node_set_children(SNLayoutTree *tree, uint32_t node, const uint32_t *children, size_t count);
void sn_layout_node_mark_dirty(SNLayoutTree *tree, uint32_t node);
enum {
  SNLayoutRightToLeft = 1,
  SNLayoutPerform = 2,
  SNLayoutBaselines = 4,
  SNLayoutStretches = 8,
  SNLayoutCollapsesMargins = 16,
};

SNSize sn_layout_compute(SNLayoutTree *tree, uint32_t node, float width, float height, float available_width,
                         float available_height, float parent_width, float parent_height, uint32_t flags, SNProbe probe,
                         void *context);
SNInline sn_layout_contain(SNLayoutTree *tree, uint32_t node, float width, float available_width, float parent_width,
                           float parent_height, uint32_t flags);
SNFrame sn_layout_node_frame(const SNLayoutTree *tree, uint32_t node);

#endif
