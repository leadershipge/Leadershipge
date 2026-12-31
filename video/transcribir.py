#!/usr/bin/env python3
# Voz -> palabras con tiempos, en este mismo computador (no sale a ningún servicio).
# Modelo: NVIDIA Parakeet TDT 0.6b v3 (25 idiomas, CC-BY-4.0) con sherpa-onnx. Uso: transcribir.py <modelo> <audio.wav 16k mono>
import json, sys, wave
import numpy as np
import sherpa_onnx

d, ruta = sys.argv[1].rstrip('/') + '/', sys.argv[2]
with wave.open(ruta) as w:
    sr = w.getframerate()
    a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
r = sherpa_onnx.OfflineRecognizer.from_transducer(
    encoder=d + 'encoder.int8.onnx', decoder=d + 'decoder.int8.onnx', joiner=d + 'joiner.int8.onnx',
    tokens=d + 'tokens.txt', model_type='nemo_transducer', num_threads=4)
s = r.create_stream()
s.accept_waveform(sr, a)
r.decode_stream(s)
R = s.result
dur = list(getattr(R, 'durations', None) or [0.16] * len(R.tokens))
# Las piezas que empiezan con espacio abren palabra; los signos se pegan a la anterior
P = []
for t, i, k in zip(R.tokens, R.timestamps, dur):
    txt = t.strip()
    nueva = t.startswith(' ') or not P
    if nueva:
        P.append({'t': txt, 'i': float(i), 'f': float(i + k)})
    else:
        P[-1]['t'] += txt
        if any(c.isalnum() for c in txt):
            P[-1]['f'] = float(i + k)
print(json.dumps([{'t': p['t'], 'i': round(p['i'], 3), 'f': round(p['f'], 3)} for p in P if p['t']], ensure_ascii=False))
