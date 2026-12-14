#pragma once
#include "Arduino.h"
#define WL_CONNECTED 3
#define WIFI_STA 1
inline size_t printIP(const IPAddress&) { return 0; }
struct WiFiT {
  int begin(const char*, const char* = nullptr) { return 0; } int status() { return 0; } void mode(int) {}
  IPAddress localIP() { return IPAddress(); } String macAddress() { return String(); } void setHostname(const char*) {}
  void disconnect() {} void reconnect() {} long RSSI() { return 0; } void setAutoReconnect(bool) {}
};
extern WiFiT WiFi;
struct WiFiClient {};
