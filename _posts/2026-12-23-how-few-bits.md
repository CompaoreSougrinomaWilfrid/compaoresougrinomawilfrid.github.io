---
title: "How few bits does a model update need?"
description: "Rounding makes radio messages shorter and training noisier. Somewhere in between, there is a precision that costs the least energy."
math: true
quantizer: true
---

A device has computed a smooth signal and must send it with a limited number of bits. How much can it round before the result stops being useful? Try it:

{% include quantizer-figure.html %}

This is a toy version of a question I work on. In this post I explain what rounding loses, what it saves, and why the best number of bits is not the smallest one.

## What rounding loses

In federated learning, devices never send their data. They send updates: long lists of numbers, one for each weight of a neural network. Stored in the usual way, each number takes 32 bits. With $$n$$ bits there are only $$2^n$$ possible values, so each weight has to move to a value on a grid. If the grid covers $$[-1, 1]$$ evenly, ends included, its spacing is

$$\Delta = \frac{2}{2^n - 1}.$$

Rounding to the nearest value gives an error of at most $$\Delta / 2$$. For a single number, you cannot do better.

For learning, another rule is often preferred: round up or down at random, and make the closer value more likely. Write $$\lfloor w \rfloor$$ for the grid value just below $$w$$. The rounded weight $$Q(w)$$ is $$\lfloor w \rfloor + \Delta$$ with probability $$p$$, and $$\lfloor w \rfloor$$ otherwise, where

$$p = \frac{w - \lfloor w \rfloor}{\Delta}.$$

One result can now be wrong by almost $$\Delta$$, twice as much as before. On average, though, it is exact: $$\mathbb{E}[Q(w)] = w$$. This matters because the server averages the updates of many devices. If $$K$$ devices round independently, the errors partly cancel, and the variance of the average is at most $$\Delta^2 / 4K$$. Nearest rounding offers no such guarantee: when the devices hold similar weights, they all make the same error.

In Python, the random rule takes a few lines:

```python
import numpy as np

def stochastic_round(w, n, rng):
    """Round weights in [-1, 1] to 2**n levels, exact on average."""
    step = 2 / (2**n - 1)
    x = (np.clip(w, -1, 1) + 1) / step
    low = np.floor(x)
    return (low + (rng.random(w.shape) < x - low)) * step - 1
```

## What rounding saves

The network in [our PIMRC 2025 paper](https://arxiv.org/abs/2509.12814) is small: 421,642 weights. Here is the size of one update, and the largest error of nearest rounding, for a few precisions.

| Bits per weight | Levels | Size of one update | Largest error |
|----------------:|-------:|-------------------:|--------------:|
| 32 | | 1,687 kB | |
| 8 | 256 | 422 kB | 0.004 |
| 4 | 16 | 211 kB | 0.067 |
| 2 | 4 | 105 kB | 0.333 |
| 1 | 2 | 53 kB | 1 |

A shorter message means less time with the radio on. Lower precision also makes each multiplication cheaper, so the device saves energy while it trains, too.

## Where the two meet

Fewer bits make each round cheaper, but noisier, and a noisier run may need more rounds to reach the same accuracy. If $$T(n)$$ is the number of rounds, the total is roughly

$$E(n) \approx T(n) \, \bigl( E_{\text{compute}}(n) + E_{\text{radio}}(n) \bigr).$$

As $$n$$ decreases, the bracket shrinks and $$T(n)$$ grows. The cheapest precision lies where the two effects balance. In our simulations, with 100 devices learning to read handwritten digits, 8-bit training reached 90% accuracy with 75% less energy than training without quantization. 4-bit training came second, ahead of 16-bit.

I would not read "8 bits" as a rule. The balance depends on the model, the radio and the data. What I take from it is that the right precision can be computed for a given device, instead of being guessed.

The [plain summary](/projects/energy-efficient-quantized-fl/) says more about the paper. If you see a mistake here, or want to discuss it, [write to me](#contact).
