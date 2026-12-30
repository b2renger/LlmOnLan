'use strict';
// The harness's camera (docs/plans/COMPUTER_SENSES_PLAN.md): Chromium's fake video capture plays a file
// (`--use-file-for-fake-video-capture`, chat-harness/main.cjs) and loops it. This writes that film: on a dark ground, a
// bright square goes from the left edge to the right one in two seconds. Generated at each run, so no binary is committed.
// A film of your own: LOL_HARNESS_CAMERA=<file.y4m or .mjpeg> before the run.

const fs = require('fs');

const W = 320, H = 240, FPS = 10, FRAMES = 20, SIDE = 60;

/** The film as Y4M, 4:2:0. @returns {Buffer} */
function cameraFixture() {
    const parts = [Buffer.from(`YUV4MPEG2 W${W} H${H} F${FPS}:1 Ip A1:1 C420jpeg\n`, 'ascii')];
    for (let f = 0; f < FRAMES; f++) {
        const y = Buffer.alloc(W * H, 40);
        const left = Math.round((W - SIDE) * (f / (FRAMES - 1)));
        for (let row = (H - SIDE) / 2; row < (H + SIDE) / 2; row++) y.fill(230, row * W + left, row * W + left + SIDE);
        parts.push(Buffer.from('FRAME\n', 'ascii'), y, Buffer.alloc(W * H / 2, 128));
    }
    return Buffer.concat(parts);
}

/** @param {string} file @returns {string} the path, for the switch */
function writeCameraFixture(file) {
    fs.writeFileSync(file, cameraFixture());
    return file;
}

module.exports = { cameraFixture, writeCameraFixture };
