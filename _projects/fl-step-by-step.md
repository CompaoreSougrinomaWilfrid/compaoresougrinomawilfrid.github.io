---
title: "Federated learning, step by step"
order: 2
period: "December 2026"
status: "Runs in the browser"
description: "Eight devices learn to read handwritten digits and nobody shares a picture. Every step of the training can be stopped and opened."
image: /assets/img/fl-step-by-step.png
picture: fl-step-by-step.png
picture_width: 2136
picture_height: 930
picture_alt: "A server and eight devices exchanging small pictures of a model, with the panel of one device: its pictures, its error and the weights it sends back"
live: "https://compaoresougrinomawilfrid.github.io/fl-step-by-step/"
code: "https://github.com/CompaoreSougrinomaWilfrid/fl-step-by-step"
links:
  - { title: "Open the live page", url: "https://compaoresougrinomawilfrid.github.io/fl-step-by-step/" }
  - { title: "Code", url: "https://github.com/CompaoreSougrinomaWilfrid/fl-step-by-step" }
---

## The idea

Federated learning is often explained with a drawing: a server, a few phones, some arrows. This page runs it instead. Eight devices hold real handwritten digits, two different digits each. They train, send their weights, the server averages them, and the round starts again.

The model is small enough to be seen: ten pictures of 8 by 8 cells, one per digit, which take shape as the rounds go by.

## What you can open

- **A device:** its pictures, which never leave it, its training error, and the weights it received, changed and sent back.
- **The server:** choose any weight and read the exact sum that produced it, device by device.
- **Your own handwriting:** write a digit and compare the shared model with what each device would answer alone.

You can also change how many digits each device knows, how many devices take part, or switch one off and watch its digits fade from the shared model.

## What comes out

Means over 5 runs of 30 rounds, on 300 digits that no device trained on:

| Who reads | Digits read correctly |
|---|---|
| One device alone | 20% |
| Shared model, two digits per device | 91% |
| Shared model, all ten digits on every device | 93% |
| One model trained on all the pictures in one place | 96% |

With all ten digits on every device, a device alone already reads 92%. Working together matters most when devices know different things.

## How it is built

There is no library and nothing recorded in advance: about 250 lines of JavaScript do the learning in the page. The same code runs from the command line, and a second version in Python with NumPy ends with the same weights.
