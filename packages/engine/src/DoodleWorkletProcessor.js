// Off-main-thread AudioWorklet for True-Peak Soft Clipping & Metering
class DoodlePeakProcessor extends AudioWorkletProcessor {
  process(inputs, outputs) {
    const input = inputs[0];
    const output = outputs[0];
    if (!input || !output) return true;

    let peak = 0;
    for (let ch = 0; ch < input.length; ch++) {
      const inCh = input[ch];
      const outCh = output[ch];
      for (let i = 0; i < inCh.length; i++) {
        // Gentle tanh soft-clipper to prevent digital distortion
        const sample = Math.tanh(inCh[i]);
        outCh[i] = sample;
        const abs = Math.abs(sample);
        if (abs > peak) peak = abs;
      }
    }
    this.port.postMessage({ peak });
    return true;
  }
}
registerProcessor('doodle-peak-processor', DoodlePeakProcessor);
