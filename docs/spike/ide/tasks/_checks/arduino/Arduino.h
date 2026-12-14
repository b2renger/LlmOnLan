// A stub of the Arduino API (AVR and ESP32 cores' common surface): a type check with g++, never a board compile.
// Built to reject what the real cores reject: no implicit String -> const char*, no const char* + const char*.
#pragma once
#include <string>
#include <cstdlib>
#include <cstdint>
#include <cstdio>
#include <cmath>
typedef uint8_t byte;
typedef bool boolean;
#define HIGH 1
#define LOW 0
#define OUTPUT 1
#define INPUT 0
#define INPUT_PULLUP 2
#define A0 14
#define A1 15
#define A2 16
#define A3 17
#define LED_BUILTIN 13
#define DEC 10
#define HEX 16
#define constrain(amt,low,high) ((amt)<(low)?(low):((amt)>(high)?(high):(amt)))
template<class T> T min(T a, T b) { return a < b ? a : b; }
template<class T> T max(T a, T b) { return a > b ? a : b; }
inline long map(long x, long a, long b, long c, long d) { return (x - a) * (d - c) / (b - a) + c; }
struct String {
  std::string s;
  String(const char* c = "") : s(c ? c : "") {}
  String(const std::string& x) : s(x) {}
  String(char c) : s(1, c) {}
  explicit String(int v) : s(std::to_string(v)) {}
  explicit String(unsigned v) : s(std::to_string(v)) {}
  explicit String(long v) : s(std::to_string(v)) {}
  explicit String(unsigned long v) : s(std::to_string(v)) {}
  String(float v, int d = 2) : s(std::to_string(v)) { (void)d; }
  String(double v, int d = 2) : s(std::to_string(v)) { (void)d; }
  void reserve(unsigned n) { s.reserve(n); }
  void trim() {}
  void toLowerCase() {} void toUpperCase() {}
  bool startsWith(const String& p) const { return s.rfind(p.s, 0) == 0; }
  bool endsWith(const String& p) const { return s.size() >= p.s.size() && s.compare(s.size() - p.s.size(), p.s.size(), p.s) == 0; }
  String substring(unsigned a) const { return String(s.substr(a)); }
  String substring(unsigned a, unsigned b) const { return String(s.substr(a, b - a)); }
  long toInt() const { return atol(s.c_str()); }
  float toFloat() const { return (float) atof(s.c_str()); }
  unsigned length() const { return s.size(); }
  char charAt(unsigned i) const { return s[i]; }
  int indexOf(char c) const { auto p = s.find(c); return p == std::string::npos ? -1 : (int) p; }
  int indexOf(const String& c) const { auto p = s.find(c.s); return p == std::string::npos ? -1 : (int) p; }
  const char* c_str() const { return s.c_str(); }
  bool equals(const String& o) const { return s == o.s; }
  bool isEmpty() const { return s.empty(); }
  void replace(const String&, const String&) {}
  String& operator+=(const String& o) { s += o.s; return *this; }
  String& operator+=(const char* o) { s += o; return *this; }
  String& operator+=(char c) { s += c; return *this; }
  String& operator+=(int v) { s += std::to_string(v); return *this; }
  String& operator+=(long v) { s += std::to_string(v); return *this; }
  String& operator+=(unsigned long v) { s += std::to_string(v); return *this; }
  String& operator+=(float v) { s += std::to_string(v); return *this; }
  String& operator+=(double v) { s += std::to_string(v); return *this; }
  char operator[](unsigned i) const { return s[i]; }
};
inline String operator+(const String& a, const String& b) { return String(a.s + b.s); }
inline String operator+(const String& a, const char* b) { return String(a.s + b); }
inline String operator+(const char* a, const String& b) { return String(std::string(a) + b.s); }
inline String operator+(const String& a, char b) { return String(a.s + b); }
inline String operator+(const String& a, int b) { return String(a.s + std::to_string(b)); }
inline String operator+(const String& a, unsigned b) { return String(a.s + std::to_string(b)); }
inline String operator+(const String& a, long b) { return String(a.s + std::to_string(b)); }
inline String operator+(const String& a, unsigned long b) { return String(a.s + std::to_string(b)); }
inline String operator+(const String& a, float b) { return String(a.s + std::to_string(b)); }
inline String operator+(const String& a, double b) { return String(a.s + std::to_string(b)); }
inline bool operator==(const String& a, const String& b) { return a.s == b.s; }
inline bool operator==(const String& a, const char* b) { return a.s == b; }
inline bool operator!=(const String& a, const String& b) { return a.s != b.s; }
inline bool operator!=(const String& a, const char* b) { return a.s != b; }
struct Printable {};
struct IPAddress { String toString() const { return String(); } };
struct SerialT {
  void begin(long) {} int available() { return 0; } int read() { return -1; } int peek() { return -1; }
  operator bool() const { return true; }
  void setTimeout(long) {} void flush() {}
  String readStringUntil(char) { return String(); }
  size_t print(const char*) { return 0; } size_t print(const String&) { return 0; } size_t print(char) { return 0; }
  size_t print(int, int = DEC) { return 0; } size_t print(unsigned, int = DEC) { return 0; } size_t print(long, int = DEC) { return 0; }
  size_t print(unsigned long, int = DEC) { return 0; } size_t print(double, int = 2) { return 0; }
  size_t println() { return 0; } size_t println(const char*) { return 0; } size_t println(const String&) { return 0; } size_t println(char) { return 0; }
  size_t println(int, int = DEC) { return 0; } size_t println(unsigned, int = DEC) { return 0; } size_t println(long, int = DEC) { return 0; }
  size_t println(unsigned long, int = DEC) { return 0; } size_t println(double, int = 2) { return 0; }
  size_t print(const IPAddress&) { return 0; } size_t println(const IPAddress&) { return 0; }
  int printf(const char*, ...) { return 0; }
  size_t write(uint8_t) { return 0; }
};
extern SerialT Serial;
inline void pinMode(int, int) {} inline void digitalWrite(int, int) {} inline int digitalRead(int) { return 0; }
inline int analogRead(int) { return 0; } inline void analogWrite(int, int) {}
inline void analogReadResolution(int) {} inline void analogSetAttenuation(int) {}
inline unsigned long millis() { return 0; } inline unsigned long micros() { return 0; }
inline void delay(unsigned long) {} inline void delayMicroseconds(unsigned) {} inline void yield() {}
#define ADC_11db 3
#define F(x) (x)
#ifdef ESP32
struct EspT { void restart() {} };
extern EspT ESP;
#endif
