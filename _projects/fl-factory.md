---
title: "Federated learning in a factory"
order: 1
period: "December 2026"
status: "Runs in the browser"
description: "A fault seen on one motor becomes known to all twelve. Vibration sensors learn together to name bearing faults, over an industrial radio network simulated slot by slot."
image: /assets/img/fl-factory.png
picture: fl-factory.png
picture_width: 2136
picture_height: 1200
picture_alt: "Plan of a cotton gin with twelve motors linked by radio to a server, the radio slots under it, and the vibration of a motor whose fault is named by the shared model"
live: "https://compaoresougrinomawilfrid.github.io/fl-factory/"
code: "https://github.com/CompaoreSougrinomaWilfrid/fl-factory"
links:
  - { title: "Open the live page", url: "https://compaoresougrinomawilfrid.github.io/fl-factory/" }
  - { title: "Code", url: "https://github.com/CompaoreSougrinomaWilfrid/fl-factory" }
---

## The setting

A cotton gin has motors everywhere: fans, cleaners, gin stands, a press. A worn bearing on one of them can stop the line. Each motor here carries a vibration sensor that has only known two faults in its past. The sensors train one model together, and no recording leaves its motor.

The vibrations are real recordings of damaged bearings from Case Western Reserve University. The learning runs for real in the page. The building, the radio and the energy are simulated.

## What you can do

- Start a fault on a motor that has never had it, and compare the answer of the shared model with the answer the motor would give alone.
- Follow each radio frame in its slot of 10 ms, over the 16 channels of the network.
- Turn channel hopping off next to a Wi-Fi network, and watch the shared model forget what the missing motors know.
- Change the number of bits per weight and see how long a round lasts.

## What comes out

Means over 5 runs of 30 rounds, with a Wi-Fi network nearby:

| Bits per weight | Faults named correctly | Duration of a round | Energy per motor and round |
|---|---|---|---|
| 32 | 96.6% | 16.1 s | 27 mJ |
| 8 | 96.3% | 5.5 s | 11 mJ |
| 4 | 96.2% | 3.8 s | 8 mJ |
| 2 | 95.2% | 2.4 s | 6 mJ |

From 32 to 4 bits, the accuracy does not change beyond the spread between runs, but a round is four times shorter. If rounds are limited to 10 seconds, 32 bits no longer fit: most updates arrive incomplete and the accuracy drops to 70%.

This data set is known to be easy, so these figures show the effect of the radio rather than the difficulty of diagnosis.

## How it works

The network follows TSCH, the time-slotted mode of IEEE 802.15.4 used by WirelessHART and 6TiSCH. A network manager reserves slots for each link, the channel changes at every slot, and lost frames are sent again. The attenuation follows the 3GPP model for indoor factories, and the energy comes from the data sheet of a common radio chip. All the constants and their sources are on the page.

Sending updates in few bits is also the subject of [our paper at IEEE PIMRC 2025](https://arxiv.org/abs/2509.12814).
