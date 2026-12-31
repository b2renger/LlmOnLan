#pragma once
#include <cstdio>
#include <cstdint>
#include <cstring>
#include <string>
#include <cmath>
#include <algorithm>
typedef uint8_t byte; typedef bool boolean; typedef unsigned int word;
#define HIGH 1
#define LOW 0
#define INPUT 0
#define OUTPUT 1
#define INPUT_PULLUP 2
#define A0 14
#define LED_BUILTIN 13
#define F(x) x
#define PROGMEM
extern unsigned long hw_now; extern int hw_pot, hw_btn; extern int hw_mode[32], hw_pwm[32]; extern int hw_delays; extern std::string hw_out;
void setup(); void loop();
inline unsigned long millis() { return hw_now; } inline unsigned long micros() { return hw_now * 1000UL; }
inline void delay(unsigned long n) { hw_delays++; hw_now += n; } inline void delayMicroseconds(unsigned) {}
inline void pinMode(int p, int m) { if (p == 0) p = 14; hw_mode[p] = m; }
inline int digitalRead(int p) { return p == 2 ? hw_btn : 0; } inline int analogRead(int p) { return (p == 14 || p == 0) ? hw_pot : 0; }
inline void analogWrite(int p, int v) { hw_pwm[p] = v; } inline void digitalWrite(int p, int v) { hw_pwm[p] = v ? 255 : 0; }
inline long map(long x, long a, long b, long c, long d) { return (x - a) * (d - c) / (b - a) + c; }
#define constrain(x, a, b) ((x) < (a) ? (a) : ((x) > (b) ? (b) : (x)))
#undef round
#define round(x) ((x) >= 0 ? (long)((x) + 0.5) : (long)((x) - 0.5))
using std::min; using std::max;
struct String { std::string s; String(const char* c = "") : s(c) {} String(int v) : s(std::to_string(v)) {} String(long v) : s(std::to_string(v)) {} String operator+(const String& o) const { String r; r.s = s + o.s; return r; } };
inline String operator+(const char* a, const String& b) { return String(a) + b; }
struct SerialT { void begin(long) {} operator bool() const { return true; }
  void print(const char* c) { hw_out += c; } void print(char c) { hw_out += c; } void print(int v) { hw_out += std::to_string(v); } void print(unsigned v) { hw_out += std::to_string(v); } void print(long v) { hw_out += std::to_string(v); } void print(unsigned long v) { hw_out += std::to_string(v); } void print(uint8_t v) { hw_out += std::to_string((int)v); } void print(double v, int d = 2) { char b[32]; snprintf(b, 32, "%.*f", d, v); hw_out += b; } void print(const String& x) { hw_out += x.s; }
  void println() { hw_out += "\n"; } template <class T> void println(T v) { print(v); hw_out += "\n"; } void println(double v, int d) { print(v, d); hw_out += "\n"; } };
extern SerialT Serial;
