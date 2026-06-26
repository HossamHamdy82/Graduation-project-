import mediapipe as mp
import inspect
print('mp file:', getattr(mp, '__file__', 'built-in'))
print('mp version:', getattr(mp, '__version__', 'unknown'))
print('has solutions:', hasattr(mp, 'solutions'))
print('dir sample:', [n for n in dir(mp) if not n.startswith('_')][:50])
