---
title: "Energy, measured rather than estimated"
description: "Five recent papers that put a meter on efficient learning, or look at how others do it."
---

A lot of work on efficient learning, mine included, estimates energy from a model. The papers below measure it, or examine how the field does.

## [Learning on 48 microcontrollers, without a server](https://arxiv.org/abs/2612.10705)

*arXiv preprint, December 2026*

Reflact runs decentralized federated learning on a public testbed of 48 wireless microcontrollers with 256 KiB of memory each. When only 4% of the devices share their model at each step, energy use falls by 93% compared with everyone exchanging with everyone. The whole saving comes from choosing who talks.

## [Ten tiny chips, one benchmark](https://arxiv.org/abs/2611.03392)

*arXiv preprint, November 2026*

The authors ran the same vision models on ten devices that draw less than a watt, and measured time and energy. On the accelerators, time followed the amount of data moved through memory. It did not follow the number of multiplications, which is the usual yardstick for designing small networks.

## [Same accuracy, up to five times the energy](https://arxiv.org/abs/2612.23255)

*arXiv preprint, December 2026*

A team at the University of Arizona profiled 234 federated training runs on eight Jetson boards. Settings that reached equal accuracy differed by up to a factor of five in energy, and by more than ten points of accuracy for the client served worst. Their tool, HIVE-FL, picks a setting under explicit limits on accuracy, time, energy and fairness.

## [What operation counts miss](https://openreview.net/forum?id=XyElCGNMrd)

*NeurIPS 2026*

Many federated learning papers report fewer operations or fewer parameters and call it an energy saving. This one measures GPU energy directly, with clients that run different architectures, then builds its pruning and its training schedule on that measurement.

## [How TinyML papers measure energy](https://arxiv.org/abs/2611.07264)

*arXiv preprint, November 2026*

Studies of energy in TinyML differ in almost everything: algorithms, instruments, metrics, optimization techniques. This review sorts them along those lines. A good place to start before choosing a measurement protocol.
