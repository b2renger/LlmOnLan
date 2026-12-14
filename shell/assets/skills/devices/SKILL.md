---
name: devices
description: >
  An Arduino or ESP32 board with LlmOnLan's Computer: the sketch (.ino) for the Arduino IDE, written in the Computer's
  protocol (115200 baud, one JSON reading a line, one-line commands), and the Computer's Receive, Code, Preview and
  Send boxes that read it, show it and answer it, over the USB cable or the farm's message bus on Wi-Fi. Use when the
  user asks for a sensor, a board, an Arduino, an ESP32, an LED, a servo, a motor, OSC, MQTT or DMX. En français : un
  capteur, une carte Arduino, un ESP32, une LED, un servo, un moteur, des lumières. Not for a page with sliders or
  buttons only.
license: MIT
---

# Devices

LlmOnLan's own skill. A board talks to LlmOnLan's **Computer** (the app's node graph), never to a project's page.

## What you can and cannot do

- **You write files.** You cannot compile, upload, open a port or reach a board. The person uploads the sketch with
  the Arduino IDE, then closes its Serial Monitor (one program at a time holds the port).
- **A page does not talk to a board:** the Preview has no Web Serial, and a page never opens a socket to a device.
  Everything to or from a board goes through the Computer's boxes:
  - **Receive** (＋ ▸ Bring in): a board's lines over the USB cable (115200 baud), or a topic of the farm's message
    bus. A line that is JSON, like `{"temp":21.5}`, flows on as data.
  - **Send**: to a device over USB serial, the farm's message bus, OSC (TouchDesigner, Max), Art-Net DMX, MQTT, a
    WebSocket or an HTTP POST. **A dry run until a person arms the outputs** in the run bar.
  - **Code**: plain JavaScript between them; `inputs.in[0]` is the first arrow's value.
  - **Preview**: shows the result (Markdown, SVG, a p5 or three.js box).
- **Only a person** picks the USB board (*Choose the board…* on the box) and arms the outputs.
- The Computer's **Learn ▸ Templates** has two to start from: **Talk to a board** (USB, both ways) and **A board on
  Wi-Fi** (an ESP32 on the farm's message bus).

## The sketch: the Computer's protocol

- `Serial.begin(115200);` one message is one line, ended by `Serial.println`.
- A reading is one JSON object a line: `{"temp":21.5}`. Lowercase names, numbers without units.
- A command from the Computer is one line too: `led 1`, `led 0`, a number (`0.75` is three quarters), `every 500`.
  Answer each with a JSON line, `{"ok":"led","value":191}`, or `{"error":"unknown: …"}`.
- Never block `loop()`: time with `millis()`, not a long `delay()`, so a command is read at once.
- Read a command one character at a time until `\n` or `\r`, and cut a line longer than 60 characters.
- The Arduino IDE wants the sketch in a folder of its own name: `temperature/temperature.ino`.
- At the top: what the board does, the protocol, the wiring for an Uno and an ESP32.

```cpp
// temperature: a TMP36 on A0 (Uno) or GPIO 34 (ESP32) says the temperature every second; "led 1" / "led 0".
// Protocol, 115200 baud, one line each: the board sends {"temp":21.5}; the Computer sends led 1, led 0, every <ms>.
#if defined(ESP32)
const int SENSOR = 34; const int LED = 2; const float VREF = 3.3; const float STEPS = 4095.0;
#else
const int SENSOR = A0; const int LED = 13; const float VREF = 5.0; const float STEPS = 1023.0;
#endif
unsigned long everyMs = 1000, last = 0;
String line = "";

void setup() {
  Serial.begin(115200);
  pinMode(LED, OUTPUT);
  line.reserve(64);
}

void handle(String cmd) {
  cmd.trim();
  if (cmd == "led 1") { digitalWrite(LED, HIGH); Serial.println("{\"ok\":\"led\",\"value\":1}"); }
  else if (cmd == "led 0") { digitalWrite(LED, LOW); Serial.println("{\"ok\":\"led\",\"value\":0}"); }
  else if (cmd.startsWith("every ")) { everyMs = constrain(cmd.substring(6).toInt(), 100, 10000); Serial.println("{\"ok\":\"every\"}"); }
  else if (cmd.length()) { Serial.print("{\"error\":\"unknown: "); Serial.print(cmd.substring(0, 40)); Serial.println("\"}"); }
}

void loop() {
  while (Serial.available() > 0) {
    char c = (char) Serial.read();
    if (c == '\n' || c == '\r') { handle(line); line = ""; }
    else if (line.length() < 60) line += c;
  }
  if (millis() - last >= everyMs) {
    last = millis();
    float volts = analogRead(SENSOR) * VREF / STEPS;
    float temp = (volts - 0.5) * 100.0;   // TMP36: 10 mV per degree, 0.5 V at 0 °C
    Serial.print("{\"temp\":");
    Serial.print(temp, 1);
    Serial.println("}");
  }
}
```

## On Wi-Fi: an ESP32 on the farm's message bus

- The farm's operator turns on **Message bus** (admin panel ▸ Plugins). The board needs the **PubSubClient** library,
  port 1883, user `lol` and the farm's password (or none).
- It publishes `lol/<board>/<name>` with a JSON payload (`lol/board1/temp`, `{"temp":21.5}`), and listens to
  `lol/<board>/<name>` for commands (`lol/board1/led`). Put the Wi-Fi name, its password, the farm's address and the
  board's name in a block of settings at the top, for the person to fill in.
- In the Computer: a Receive box on the bus with the topic `lol/+/temp`; a Send box on the bus to `lol/board1/led`;
  a Trigger box on a topic runs the graph on each message, only while the outputs are armed.

## In the Computer

Over USB: **Receive** (USB serial, 115200, *the latest message*) → **Code** → **Preview**, and **Code** → **Send** (USB
serial) for the answer back. A Code box that turns a reading into words:

```js
const r = inputs.in.find((v) => v && typeof v === 'object') || {};
const t = Number(r.temp);
if (!Number.isFinite(t)) return 'Waiting for the board…';
return '## ' + t.toFixed(1) + ' °C\n' + (t > 26 ? 'Too warm: open a window.' : 'Fine.');
```

- To OSC (TouchDesigner, Max) or DMX lights: a Send box set to OSC or Art-Net, the address typed by the person.
- A picture that moves with the reading: a Code box writes a p5 or three.js box's code with the number in it (the
  `computer-box` skill).
- With the `mcp__computer__*` tools (*Use the Computer* on): `add_box` with `receive`
  (`{"transport": "serial", "baud": 115200, "take": "latest"}`), `code`, `markdown`, `send`
  (`{"transport": "serial", "baud": 115200}`), then `connect_boxes`. The board stays for the person to choose.

## What to write, and to say

1. The sketch, in `<name>/<name>.ino`.
2. A short `README.md` beside it: the parts and the wiring, then Upload (board, port), the Serial Monitor at 115200 to
   check it and close, and the boxes to place in the Computer with their settings.
3. In your answer: what the person does next, in that order. Never wire mains voltage; a motor or many LEDs get their
   own supply, with the grounds joined.
