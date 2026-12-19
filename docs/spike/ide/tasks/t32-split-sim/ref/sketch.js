// Murmuration: dots that flock, for the hall's projection. p5.js draws what sim.js computes. Click to scatter them.
let sim;

function setup() {
  createCanvas(800, 600);
  colorMode(HSB, 360, 100, 100);
  noStroke();
  sim = Sim.create({ seed: 42, width, height, count: 60 });
}

function draw() {
  background(0, 0, 4);
  sim.step();
  for (const d of sim.dots) {
    fill(d.hue, 80, 100);
    circle(d.x, d.y, 6);
  }
}

function mousePressed() {
  sim.scatter();
}
