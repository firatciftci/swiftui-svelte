#ifndef HERMES_SHIM_H
#define HERMES_SHIM_H

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

typedef struct SNHRuntime SNHRuntime;
typedef struct SNHValue SNHValue;

typedef enum SNHKind {
    SNHKindUndefined,
    SNHKindNull,
    SNHKindBoolean,
    SNHKindNumber,
    SNHKindString,
    SNHKindObject,
} SNHKind;

typedef void (*SNHHostCallback)(void *user, size_t argc, SNHValue *const *argv, SNHValue **result, SNHValue **exception);
typedef void (*SNHFinalizer)(void *user);
typedef void (*SNHErrorHandler)(void *user, SNHValue *error);

SNHRuntime *snh_runtime_create(void);
void snh_runtime_on_error(SNHRuntime *runtime, SNHErrorHandler report, void *user);
void snh_runtime_destroy(SNHRuntime *runtime);
void snh_runtime_collect_garbage(SNHRuntime *runtime);

void snh_value_release(SNHValue *value);
SNHValue *snh_value_copy(SNHRuntime *runtime, SNHValue *value);
SNHKind snh_value_kind(SNHValue *value);
bool snh_value_truthy(SNHRuntime *runtime, SNHValue *value);
bool snh_value_is_array(SNHRuntime *runtime, SNHValue *value);
bool snh_value_is_function(SNHRuntime *runtime, SNHValue *value);
bool snh_value_is_typed_array(SNHRuntime *runtime, SNHValue *value);

SNHValue *snh_global(SNHRuntime *runtime);
SNHValue *snh_undefined(void);
SNHValue *snh_null(void);
SNHValue *snh_boolean(SNHRuntime *runtime, bool value);
SNHValue *snh_number(double value);
SNHValue *snh_string(SNHRuntime *runtime, const char *utf8, size_t length);
SNHValue *snh_object(SNHRuntime *runtime);
SNHValue *snh_array(SNHRuntime *runtime, size_t count, SNHValue *const *values);
SNHValue *snh_bytes(SNHRuntime *runtime, const uint8_t *data, size_t length);
SNHValue *snh_error(SNHRuntime *runtime, const char *utf8, size_t length);
SNHValue *snh_function(SNHRuntime *runtime, SNHHostCallback callback, void *user, SNHFinalizer finalizer);

double snh_value_number(SNHRuntime *runtime, SNHValue *value);
int32_t snh_value_int32(SNHRuntime *runtime, SNHValue *value);
char *snh_value_string(SNHRuntime *runtime, SNHValue *value, size_t *length, SNHValue **exception);
uint16_t *snh_value_utf16(SNHRuntime *runtime, SNHValue *value, size_t *length, SNHValue **exception);
bool snh_value_bytes(SNHRuntime *runtime, SNHValue *value, uint8_t **data, size_t *length);

SNHValue *snh_get(SNHRuntime *runtime, SNHValue *object, const char *name, size_t length, SNHValue **exception);
bool snh_set(SNHRuntime *runtime, SNHValue *object, const char *name, size_t length, SNHValue *value, SNHValue **exception);
SNHValue *snh_get_index(SNHRuntime *runtime, SNHValue *object, size_t index, SNHValue **exception);
SNHValue *snh_call(SNHRuntime *runtime, SNHValue *function, SNHValue *thisValue, size_t argc, SNHValue *const *argv, SNHValue **exception);
SNHValue *snh_invoke(SNHRuntime *runtime, SNHValue *object, const char *name, size_t length, size_t argc, SNHValue *const *argv, SNHValue **exception);

SNHValue *snh_evaluate(SNHRuntime *runtime, const char *source, size_t sourceLength, const char *url, SNHValue **exception);
SNHValue *snh_evaluate_bytecode(SNHRuntime *runtime, const uint8_t *bytes, size_t length, const char *url, SNHValue **exception);

#ifdef __cplusplus
}
#endif

#endif
