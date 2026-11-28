# Pontos em aberto

Os seis pontos originais foram decididos em 28/11/2026: ver D21 a D30 em
[decisoes.md](decisoes.md).

## Provisórios

Suposições feitas durante a implementação que ainda precisam do aval do casal. Quem implementa
registra aqui, no formato abaixo, em vez de mudar `decisoes.md`.

```
### Pnn. <assunto> (tarefa Tn)
- Situação: o que não estava definido
- Escolha provisória: o que foi feito e por quê
- Onde mudar: arquivo ou função
```

### P01. Reabrir mês com meses seguintes fechados (tarefa T6)
- Situação: D15 diz que o app avisa sobre os meses seguintes; D26 exige fechar em ordem.
- Escolha provisória: reabrir o mês M reabre também, em cascata, os meses seguintes fechados da
  mesma conta, depois de uma confirmação que lista quais são. Assim a cadeia de saldos iniciais
  nunca fica inconsistente.
- Onde mudar: serviço de reabertura do fechamento (T6).
