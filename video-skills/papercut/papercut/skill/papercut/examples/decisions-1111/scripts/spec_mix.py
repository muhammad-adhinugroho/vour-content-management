import sys, numpy as np, librosa, librosa.display, matplotlib
matplotlib.use('Agg'); import matplotlib.pyplot as plt
f, out = sys.argv[1], sys.argv[2]
cuts = [float(c) for c in sys.argv[3].split(',')]
y, sr = librosa.load(f, sr=44100, mono=True)
D = librosa.amplitude_to_db(np.abs(librosa.stft(y, n_fft=2048, hop_length=256)), ref=np.max)
fig, ax = plt.subplots(2, 1, figsize=(30, 9), gridspec_kw={'height_ratios': [3, 1]}, sharex=True)
librosa.display.specshow(D, sr=sr, hop_length=256, x_axis='time', y_axis='log', ax=ax[0], cmap='magma', vmin=-80)
ax[1].plot(np.arange(len(y)) / sr, y, lw=0.3, color='k')
for a in ax:
    for c in cuts: a.axvline(c, color='cyan', lw=1.2)
ax[1].set_xticks(np.arange(0, len(y) / sr, 0.5))
plt.tight_layout(); plt.savefig(out, dpi=60)
