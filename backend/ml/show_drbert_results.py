import sys
sys.stdout.reconfigure(encoding='utf-8')
import json

with open('results/metrics_results.json', encoding='utf-8') as f:
    metrics = json.load(f)

drbert = next(m for m in metrics if 'DrBERT' in m['model'])

print()
print('-' * 51)
print('  RESULTATS DrBERT (medecine FR) -- Jeu de test')
print('=' * 51)
print()
print(f'  Accuracy  : {drbert["accuracy"]:.4f}')
print(f'  Precision : {drbert["precision"]:.4f}')
print(f'  Recall    : {drbert["recall"]:.4f}')
print(f'  F1-Score  : {drbert["f1"]:.4f}')
print(f'  AUC-ROC   : {drbert["auc_roc"]:.4f}')
print()
print('=' * 51)
print()
