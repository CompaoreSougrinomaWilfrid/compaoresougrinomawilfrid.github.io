---
title: "Energy-efficient quantized federated learning"
order: 1
period: "2024 to 2025"
status: "Published at IEEE PIMRC 2025"
where: "College of Computing, UM6P, with Yaya Etiabi, El Mehdi Amhoud and Mohamad Assaad"
description: "Choosing the number of bits, the transmit power and the accepted error rate together, so that IoT devices reach a target accuracy for less energy."
links:
  - { title: "Paper", url: "https://arxiv.org/abs/2509.12814" }
---

## The problem

Federated learning keeps data on the devices, but it asks a lot of them. In every round, each selected device trains a neural network and sends an update by radio. For a sensor on a battery, both steps are expensive.

There is a second difficulty. Models of the radio link often assume very long messages, for which errors can be made as rare as one likes. IoT devices send short packets, and some of them are lost.

## What we did

- We modelled the uplink with finite-blocklength theory, so that every packet has an explicit probability of being lost.
- We quantized the network, both during training on the device and for transmission.
- We made the server aware of errors: an update that fails to arrive is ignored instead of corrupting the average.
- We searched for the transmit power and the error probability with CMA-ES, an evolutionary optimizer, and then compared precisions at that operating point.

## What we found

The simulations use 100 devices, 10 of them selected at random in each round, and the MNIST dataset.

- 8-bit training reached 90% accuracy with the least energy: 75% less than training without quantization.
- 4-bit training was also much cheaper than 16-bit or unquantized training, though not as cheap as 8-bit.
- Higher error rates slowed learning down and left the model less accurate.

MNIST is a small dataset. Harder datasets and a comparison with other energy-aware methods are the next steps named in the paper.

## Read it

- [Paper on arXiv](https://arxiv.org/abs/2509.12814)
- [BibTeX entry](/publications/)
- [How few bits does a model update need?](/blog/how-few-bits/), a blog post on the idea behind the paper
