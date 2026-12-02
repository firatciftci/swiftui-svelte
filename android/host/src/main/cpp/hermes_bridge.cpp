#include <android/log.h>
#include <hermes/hermes.h>
#include <jni.h>
#include <jsi/jsi.h>

#include <chrono>
#include <cstdint>
#include <map>
#include <memory>
#include <string>
#include <utility>
#include <vector>

using facebook::hermes::makeHermesRuntime;
using facebook::jsi::Buffer;
using facebook::jsi::Function;
using facebook::jsi::JSError;
using facebook::jsi::Object;
using facebook::jsi::PropNameID;
using facebook::jsi::Runtime;
using facebook::jsi::String;
using facebook::jsi::Value;

namespace {

constexpr int kProtocol = 4;
constexpr double kMinimumIntervalMs = 4;

class BytecodeBuffer final : public Buffer {
 public:
  explicit BytecodeBuffer(std::string bytes) : bytes_(std::move(bytes)) {}
  size_t size() const override { return bytes_.size(); }
  const uint8_t* data() const override {
    return reinterpret_cast<const uint8_t*>(bytes_.data());
  }

 private:
  std::string bytes_;
};

struct Timer {
  std::shared_ptr<Function> callback;
  bool repeats;
  double delayMs;
};

std::string toUtf8(Runtime& rt, const Value& value) {
  if (value.isString()) return value.asString(rt).utf8(rt);
  if (value.isNull() || value.isUndefined()) return {};
  return value.toString(rt).utf8(rt);
}

jbyteArray toJava(JNIEnv* env, const std::string& text) {
  const auto size = static_cast<jsize>(text.size());
  jbyteArray array = env->NewByteArray(size);
  env->SetByteArrayRegion(array, 0, size,
                          reinterpret_cast<const jbyte*>(text.data()));
  return array;
}

std::string fromJava(JNIEnv* env, jbyteArray array) {
  if (array == nullptr) return {};
  const jsize size = env->GetArrayLength(array);
  std::string text(static_cast<size_t>(size), '\0');
  env->GetByteArrayRegion(array, 0, size, reinterpret_cast<jbyte*>(text.data()));
  return text;
}

class Engine {
 public:
  Engine(JNIEnv* env, jobject host)
      : env_(env),
        host_(env->NewGlobalRef(host)),
        origin_(std::chrono::steady_clock::now()),
        timeOriginMs_(std::chrono::duration<double, std::milli>(
                          std::chrono::system_clock::now().time_since_epoch())
                          .count()) {
    jclass cls = env->GetObjectClass(host);
    onCommit_ = env->GetMethodID(cls, "onCommit", "([B[BZI)V");
    onInvoke_ = env->GetMethodID(cls, "onInvoke", "(I[B[B)V");
    onLog_ = env->GetMethodID(cls, "onLog", "([B[B)V");
    onRequestFrame_ = env->GetMethodID(cls, "onRequestFrame", "()V");
    onReportError_ = env->GetMethodID(cls, "onReportError", "([B)V");
    onEnvironment_ = env->GetMethodID(cls, "onEnvironment", "()[B");
    onStorageLoad_ = env->GetMethodID(cls, "onStorageLoad", "()[B");
    onStorageSave_ = env->GetMethodID(cls, "onStorageSave", "([B)V");
    onAction_ = env->GetMethodID(cls, "onAction", "(I[B[B)V");
    onSchedule_ = env->GetMethodID(cls, "onSchedule", "(ID)V");
    env->DeleteLocalRef(cls);
    runtime_ = makeHermesRuntime();
    install();
  }

  ~Engine() {
    timers_.clear();
    env_->DeleteGlobalRef(host_);
  }

  Engine(const Engine&) = delete;
  Engine& operator=(const Engine&) = delete;

  void enter(JNIEnv* env) { env_ = env; }

  Runtime& rt() { return *runtime_; }

  void evaluate(const std::string& bytecode) {
    auto buffer = std::make_shared<BytecodeBuffer>(bytecode);
    auto prepared = rt().prepareJavaScript(buffer, "app.hbc");
    rt().evaluatePreparedJavaScript(prepared);
    rt().drainMicrotasks();
  }

  void callGlobal(const std::string& name, const std::string& argumentsJson) {
    Runtime& r = rt();
    Value parsed = r.global()
                       .getPropertyAsObject(r, "JSON")
                       .getPropertyAsFunction(r, "parse")
                       .call(r, String::createFromUtf8(r, argumentsJson));
    facebook::jsi::Array list = parsed.asObject(r).asArray(r);
    const size_t count = list.size(r);
    std::vector<Value> arguments;
    arguments.reserve(count);
    for (size_t index = 0; index < count; index++)
      arguments.push_back(list.getValueAtIndex(r, static_cast<uint32_t>(index)));
    Value target = r.global().getProperty(r, name.c_str());
    if (!target.isObject() || !target.asObject(r).isFunction(r))
      throw JSError(r, "missing global " + name);
    const Value* first = arguments.data();
    target.asObject(r).asFunction(r).callWithThis(r, r.global(), first, count);
    r.drainMicrotasks();
  }

  void fireTimer(int id) {
    auto found = timers_.find(id);
    if (found == timers_.end()) return;
    auto callback = found->second.callback;
    const bool repeats = found->second.repeats;
    const double delay = found->second.delayMs;
    if (!repeats) timers_.erase(found);
    callback->call(rt());
    rt().drainMicrotasks();
    if (repeats && timers_.count(id) != 0) schedule(id, delay);
  }

  double now() const {
    return std::chrono::duration<double, std::milli>(
               std::chrono::steady_clock::now() - origin_)
        .count();
  }

  void report(const std::string& message) {
    jbyteArray bytes = toJava(env_, message);
    env_->CallVoidMethod(host_, onReportError_, bytes);
    env_->DeleteLocalRef(bytes);
  }

 private:
  void schedule(int id, double delayMs) {
    env_->CallVoidMethod(host_, onSchedule_, static_cast<jint>(id), delayMs);
  }

  void define(const char* name, unsigned count, facebook::jsi::HostFunctionType fn) {
    Runtime& r = rt();
    r.global().setProperty(
        r, name,
        Function::createFromHostFunction(r, PropNameID::forAscii(r, name),
                                         count, std::move(fn)));
  }

  void install() {
    Runtime& r = rt();
    r.global().setProperty(r, "__nativeProtocol", Value(kProtocol));
    r.global().setProperty(r, "__nativeTimeOrigin", Value(timeOriginMs_));

    define("__nativeCommit", 3,
           [this](Runtime& r, const Value&, const Value* args, size_t count) {
             jbyteArray json = toJava(env_, toUtf8(r, args[0]));
             jbyteArray animation =
                 count > 1 && args[1].isString()
                     ? toJava(env_, toUtf8(r, args[1]))
                     : nullptr;
             const bool hasCompletion = count > 2 && args[2].isNumber();
             const jint completion =
                 hasCompletion ? static_cast<jint>(args[2].getNumber()) : 0;
             env_->CallVoidMethod(host_, onCommit_, json, animation,
                                  static_cast<jboolean>(hasCompletion),
                                  completion);
             env_->DeleteLocalRef(json);
             if (animation != nullptr) env_->DeleteLocalRef(animation);
             return Value::undefined();
           });
    define("__nativeNow", 0,
           [this](Runtime&, const Value&, const Value*, size_t) {
             return Value(now());
           });
    define("__nativeRequestFrame", 0,
           [this](Runtime&, const Value&, const Value*, size_t) {
             env_->CallVoidMethod(host_, onRequestFrame_);
             return Value::undefined();
           });
    define("__nativeInvoke", 3,
           [this](Runtime& r, const Value&, const Value* args, size_t) {
             jbyteArray method = toJava(env_, toUtf8(r, args[1]));
             jbyteArray json = toJava(env_, toUtf8(r, args[2]));
             env_->CallVoidMethod(host_, onInvoke_,
                                  static_cast<jint>(args[0].getNumber()),
                                  method, json);
             env_->DeleteLocalRef(method);
             env_->DeleteLocalRef(json);
             return Value::undefined();
           });
    define("__nativeAction", 3,
           [this](Runtime& r, const Value&, const Value* args, size_t) {
             jbyteArray name = toJava(env_, toUtf8(r, args[1]));
             jbyteArray json = toJava(env_, toUtf8(r, args[2]));
             env_->CallVoidMethod(host_, onAction_,
                                  static_cast<jint>(args[0].getNumber()), name,
                                  json);
             env_->DeleteLocalRef(name);
             env_->DeleteLocalRef(json);
             return Value::undefined();
           });
    define("__nativeLog", 2,
           [this](Runtime& r, const Value&, const Value* args, size_t) {
             jbyteArray level = toJava(env_, toUtf8(r, args[0]));
             jbyteArray message = toJava(env_, toUtf8(r, args[1]));
             env_->CallVoidMethod(host_, onLog_, level, message);
             env_->DeleteLocalRef(level);
             env_->DeleteLocalRef(message);
             return Value::undefined();
           });
    define("__nativeEnvironment", 0,
           [this](Runtime& r, const Value&, const Value*, size_t) {
             return String::createFromUtf8(r, readBytes(onEnvironment_));
           });
    define("__nativeStorageLoad", 0,
           [this](Runtime& r, const Value&, const Value*, size_t) {
             return String::createFromUtf8(r, readBytes(onStorageLoad_));
           });
    define("__nativeStorageSave", 1,
           [this](Runtime& r, const Value&, const Value* args, size_t) {
             jbyteArray json = toJava(env_, toUtf8(r, args[0]));
             env_->CallVoidMethod(host_, onStorageSave_, json);
             env_->DeleteLocalRef(json);
             return Value::undefined();
           });
    define("__nativeReportError", 1,
           [this](Runtime& r, const Value&, const Value* args, size_t) {
             report(toUtf8(r, args[0]));
             return Value::undefined();
           });
    define("setTimeout", 2, [this](Runtime& r, const Value&, const Value* args,
                                   size_t count) {
      return startTimer(r, args, count, false);
    });
    define("setInterval", 2, [this](Runtime& r, const Value&, const Value* args,
                                    size_t count) {
      return startTimer(r, args, count, true);
    });
    define("clearTimeout", 1,
           [this](Runtime&, const Value&, const Value* args, size_t count) {
             if (count > 0 && args[0].isNumber())
               timers_.erase(static_cast<int>(args[0].getNumber()));
             return Value::undefined();
           });
    define("clearInterval", 1,
           [this](Runtime&, const Value&, const Value* args, size_t count) {
             if (count > 0 && args[0].isNumber())
               timers_.erase(static_cast<int>(args[0].getNumber()));
             return Value::undefined();
           });
  }

  Value startTimer(Runtime& r, const Value* args, size_t count, bool repeats) {
    if (count == 0 || !args[0].isObject() || !args[0].asObject(r).isFunction(r))
      throw facebook::jsi::JSError(r, "The callback must be a function.");
    double delay = count > 1 && args[1].isNumber() ? args[1].getNumber() : 0;
    if (!(delay >= 0)) delay = 0;
    if (delay > 2147483647.0) delay = 0;
    if (repeats && delay < kMinimumIntervalMs) delay = kMinimumIntervalMs;
    const int id = nextTimerId_++;
    timers_.emplace(id, Timer{std::make_shared<Function>(
                              args[0].asObject(r).asFunction(r)),
                          repeats, delay});
    schedule(id, delay);
    return Value(id);
  }

  std::string readBytes(jmethodID method) {
    auto array = static_cast<jbyteArray>(
        env_->CallObjectMethod(host_, method));
    std::string text = fromJava(env_, array);
    env_->DeleteLocalRef(array);
    return text;
  }

  JNIEnv* env_;
  jobject host_;
  std::chrono::steady_clock::time_point origin_;
  double timeOriginMs_;
  std::unique_ptr<facebook::hermes::HermesRuntime> runtime_;
  std::map<int, Timer> timers_;
  int nextTimerId_ = 1;
  jmethodID onCommit_{};
  jmethodID onInvoke_{};
  jmethodID onLog_{};
  jmethodID onRequestFrame_{};
  jmethodID onReportError_{};
  jmethodID onEnvironment_{};
  jmethodID onStorageLoad_{};
  jmethodID onStorageSave_{};
  jmethodID onAction_{};
  jmethodID onSchedule_{};
};

Engine* engineOf(jlong handle) { return reinterpret_cast<Engine*>(handle); }

jbyteArray failure(JNIEnv* env, const std::exception& error) {
  return toJava(env, error.what());
}

jbyteArray jsFailure(JNIEnv* env, JSError& error) {
  std::string message = error.getStack().empty()
                            ? error.getMessage()
                            : error.getStack();
  return toJava(env, message);
}

}  // namespace

extern "C" {

JNIEXPORT jlong JNICALL
Java_dev_sveltenative_host_NativeRuntime_create(JNIEnv* env, jobject,
                                                jobject host) {
  return reinterpret_cast<jlong>(new Engine(env, host));
}

JNIEXPORT jdouble JNICALL
Java_dev_sveltenative_host_NativeRuntime_now(JNIEnv*, jobject, jlong handle) {
  return engineOf(handle)->now();
}

JNIEXPORT void JNICALL
Java_dev_sveltenative_host_NativeRuntime_destroy(JNIEnv*, jobject,
                                                 jlong handle) {
  delete engineOf(handle);
}

JNIEXPORT jbyteArray JNICALL
Java_dev_sveltenative_host_NativeRuntime_evaluate(JNIEnv* env, jobject,
                                                  jlong handle,
                                                  jbyteArray bytecode) {
  Engine* engine = engineOf(handle);
  engine->enter(env);
  try {
    engine->evaluate(fromJava(env, bytecode));
    return nullptr;
  } catch (JSError& error) {
    return jsFailure(env, error);
  } catch (const std::exception& error) {
    return failure(env, error);
  }
}

JNIEXPORT jbyteArray JNICALL
Java_dev_sveltenative_host_NativeRuntime_call(JNIEnv* env, jobject,
                                              jlong handle, jbyteArray name,
                                              jbyteArray argumentsJson) {
  Engine* engine = engineOf(handle);
  engine->enter(env);
  try {
    engine->callGlobal(fromJava(env, name), fromJava(env, argumentsJson));
    return nullptr;
  } catch (JSError& error) {
    return jsFailure(env, error);
  } catch (const std::exception& error) {
    return failure(env, error);
  }
}

JNIEXPORT jbyteArray JNICALL
Java_dev_sveltenative_host_NativeRuntime_fireTimer(JNIEnv* env, jobject,
                                                   jlong handle, jint id) {
  Engine* engine = engineOf(handle);
  engine->enter(env);
  try {
    engine->fireTimer(id);
    return nullptr;
  } catch (JSError& error) {
    return jsFailure(env, error);
  } catch (const std::exception& error) {
    return failure(env, error);
  }
}

}
