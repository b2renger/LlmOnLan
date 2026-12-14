#pragma once
#include "WiFi.h"
#include <functional>
#define MQTT_CALLBACK_SIGNATURE std::function<void(char*, uint8_t*, unsigned int)> callback
struct PubSubClient {
  PubSubClient() {} explicit PubSubClient(WiFiClient&) {}
  PubSubClient& setServer(const char*, uint16_t) { return *this; }
  PubSubClient& setCallback(std::function<void(char*, uint8_t*, unsigned int)>) { return *this; }
  PubSubClient& setClient(WiFiClient&) { return *this; }
  PubSubClient& setBufferSize(uint16_t) { return *this; }
  PubSubClient& setKeepAlive(uint16_t) { return *this; }
  bool connect(const char*) { return true; }
  bool connect(const char*, const char*, const char*) { return true; }
  bool connected() { return true; }
  bool subscribe(const char*) { return true; }
  bool subscribe(const char*, uint8_t) { return true; }
  bool publish(const char*, const char*) { return true; }
  bool publish(const char*, const char*, bool) { return true; }
  bool publish(const char*, const uint8_t*, unsigned int) { return true; }
  bool loop() { return true; }
  int state() { return 0; }
  void disconnect() {}
};
