#include "Arduino.h"
#include "sketch.inc"
unsigned long hw_now = 0; int hw_pot = 512, hw_btn = 1; int hw_mode[32], hw_pwm[32]; int hw_delays = 0; std::string hw_out; SerialT Serial;
static void hw_run(int ms) { for (int i = 0; i < ms * 4; i++) { if (i % 4 == 0) hw_now++; loop(); } }
static void hw_press(int hold) { for (int i = 0; i < 4; i++) { hw_btn = 0; hw_run(1); hw_btn = 1; hw_run(1); } hw_btn = 0; hw_run(hold); for (int i = 0; i < 4; i++) { hw_btn = 1; hw_run(1); hw_btn = 0; hw_run(1); } hw_btn = 1; hw_run(150); }
static int hw_lines() { int n = 0; for (char c : hw_out) n += c == '\n'; return n; }
int main() { std::string f; auto no = [&](bool ok, const char* w) { if (!ok) { if (!f.empty()) f += "; "; f += w; } };
  setup(); no(hw_mode[2] == INPUT_PULLUP, "pin 2 is not INPUT_PULLUP"); hw_run(300); no(hw_pwm[9] == 0, "lit at the start");
  hw_press(80); no(std::abs(hw_pwm[9] - 128) <= 6, "one press at half does not give half"); hw_pot = 1023; hw_run(50); no(hw_pwm[9] >= 250, "full pot is not full light"); hw_pot = 0; hw_run(50); no(hw_pwm[9] <= 3, "pot at zero is not dark"); hw_pot = 1023; hw_run(50);
  hw_out.clear(); hw_run(5000); int n = hw_lines(); no(n >= 9 && n <= 11, "not two lines a second"); no(hw_out.find("100") != std::string::npos, "no 100 on the monitor at full"); no(hw_out.find('%') != std::string::npos, "no % sign");
  hw_press(3000); no(hw_pwm[9] == 0, "a long press is not one change (off)"); hw_out.clear(); hw_run(1100); no(hw_out.find("100") == std::string::npos && hw_out.find('0') != std::string::npos, "not 0 % when off");
  hw_press(60); no(hw_pwm[9] >= 250, "third press does not light it"); no(hw_delays == 0, "delay() used");
  printf("{\"pass\":%s,\"fails\":\"%s\",\"pwm9\":%d,\"lines5s\":%d}\n", f.empty() ? "true" : "false", f.c_str(), hw_pwm[9], n); }
