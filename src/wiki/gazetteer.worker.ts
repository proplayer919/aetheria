import { buildGazetteer } from "./gazetteer";

self.onmessage = (event: MessageEvent<{ universeSeed: number; radius: number }>) => {
  self.postMessage({
    entries: buildGazetteer(event.data.universeSeed, event.data.radius),
  });
};
