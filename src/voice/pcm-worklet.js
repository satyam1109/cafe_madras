// A 40 ms mono packet with an explicit flush so Finish never truncates the last word.
class CounterMicrophone extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = new Int16Array(960);
    this.position = 0;
    this.finished = false;
    this.port.onmessage = () => {
      this.finished = true;
      if (this.position)
        this.port.postMessage(this.buffer.slice(0, this.position).buffer);
      this.port.postMessage("flushed");
    };
  }
  process(inputs) {
    const channel = inputs[0]?.[0];
    if (this.finished || !channel) return true;
    for (const value of channel) {
      const sample = Math.min(1, Math.max(-1, value));
      this.buffer[this.position++] = Math.round(
        sample * (sample < 0 ? 32768 : 32767),
      );
      if (this.position === this.buffer.length) {
        this.port.postMessage(this.buffer.buffer, [this.buffer.buffer]);
        this.buffer = new Int16Array(960);
        this.position = 0;
      }
    }
    return true;
  }
}
registerProcessor("counter-microphone", CounterMicrophone);
