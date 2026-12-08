**English** | [简体中文](README.zh-CN.md)

# AI Cognition Sphere

> AI is not a line that simply gets harder.

An AI cognition map you can enter. It begins with visible capabilities, then moves inward through models, systems, real-world action, failure conditions, foundational theory, and questions that remain unresolved at the boundary.

[Enter the 3D sphere](https://ai-cognition-sphere.ai-cognition-sphere.workers.dev) · [Open the readable index](https://ai-cognition-sphere.ai-cognition-sphere.workers.dev/read) · **[Download the offline edition](https://github.com/dalaofei1154/ai-cognition-sphere/releases/download/v2.0.0/AI-Cognition-Sphere-v2.0.0-Universal-Offline.zip)** · [View the v2.0.0 release](https://github.com/dalaofei1154/ai-cognition-sphere/releases/tag/v2.0.0)

![AI Cognition Sphere: from visible capabilities to cognitive boundaries](public/readme/en-overview.webp)

The links above and the screenshots below show the published v2.0.0 release. The AITI features described here are available in the development build. [Run it locally](#run-locally)

### Use it offline

Download and extract `AI-Cognition-Sphere-v2.0.0-Universal-Offline.zip`, then open `AI-Cognition-Sphere-v2.0.0.html` in a current desktop browser. The same package works on Windows and macOS without installation, Node.js, or a network connection. The repository's **Code → Download ZIP** option contains the source code; use the offline-edition link above for the ready-to-open version.

## Why this sphere exists

I once tried to connect a language model to a system that interacted with a physical device.

At first, I was thinking about prompts, sensors, and control logic. Once the model began to affect the physical world, however, the questions changed quickly. Did it have enough information? Had it understood the person's intent? Could its judgment be trusted? If it was wrong, would the consequences be acceptable?

The model's judgments were probabilistic. The device's actions were real, and some of their consequences could not be undone.

More sensors, rules, follow-up questions, and human confirmation could reduce the risk, but every safeguard introduced another cost. In this experiment, the cost of confirming intent eventually exceeded the value of the action itself. I removed the language model from the core control path and ended the experiment.

The experiment stopped, but one question remained:

> What lies between a capability that appears to work and one that can be relied on in the real world?

This sphere grew from that question. The original device is not shown, and details tied to personal identity have been removed. What remains is the path of questions that kept moving inward.

## How the sphere encodes a cognitive structure

The sphere is not decoration. It is the structure of the model itself.

- **Radius** moves inward toward the conditions under which a capability holds. It does not represent rank or value.
- **Angle** separates branches of inquiry. It does not impose a fixed sequence.
- **Color** distinguishes the eight cognitive layers.
- **Size** suggests a node's structural role, not its importance.
- **Lines** represent explicitly defined semantic relations.
- **Glow** marks regions that are active, attended to, or traversed.
- **The dark core** is reserved for questions that remain unknown and cannot be fully illuminated.

![Nodes, semantic relations, and the unknown core](public/readme/en-structure-core.webp)

*Radius, color, scale, relations, and glow work together to describe each node. The dark core is kept for what remains unresolved.*

From the outside inward, the eight layers are:

1. Surface — Encounter AI
2. Build — Organize Capability
3. Model — Model Mechanisms
4. System — Production Systems
5. Action — Touch Reality
6. Failure — Conditions of Capability
7. Theory — Foundations
8. Boundary — Unresolved Questions

<p align="center">
  <img
    src="public/readme/en-cognitive-radius.webp"
    width="300"
    alt="The eight cognitive radii of AI Cognition Sphere"
  />
</p>

This is a cognitive model shaped by practical experience, not the one correct way to classify AI.

## What the work contains

- **201 concept nodes** spanning visible capabilities, building methods, model mechanisms, production systems, real-world action, failure conditions, foundational theory, and cognitive boundaries.
- **8 cognitive radii** that move toward conditions of validity, not from beginner to advanced.
- **270 semantic relations** drawn as flowing points that form the sphere and connect related concepts.
- **A 50-node author path** recording the questions that came up in one real project.
- **Personal constellation tours** with a comet marking the current leg and captions introducing each station. You can also rotate and zoom your route freely in 3D.
- **Bilingual content and sources** for every node: a plain-language introduction, definition, authorial interpretation, practical significance, a question to carry forward, editorial status, review date, and references.
- **A readable index** containing every node and source without requiring WebGL.
- **Shareable state** for concepts, views, layers, and language through the URL.

![The 50-node author path formed through a real project](public/readme/en-author-path.webp)

*The author path lets one route through the structure come into view. It is a record of practice, not a prescribed order of study.*

![Definitions, authorial interpretation, sources, and related concepts inside a node](public/readme/en-concept-detail.webp)

*In the development build, each node opens with a plain-language explanation and related concepts. Expand the details for its definition, significance, next question, and sources.*

## Find your place on the star chart

- **Find my AITI in 30 seconds.** Pick at least three things you have done with AI to light up the corresponding stars and get a first reading. This works entirely in the browser.
- **Write my story for a precise reading.** Describe what you did, copy the generated prompt to the AI you use, then paste its `ACS-PATH 1` reply into the sphere. You can also use the built-in sample reply to try the full flow.
- **Dive from surface to boundary.** Follow the eight layers in order, or choose **Just explore** to move at your own pace.

To try a route straight away, choose the option to paste an existing reply and enter this example.

```text
ACS-PATH 1
title: Giving my chatbot sources
1:CHATBOT | I asked for a summary
1:PROMPT | I narrowed the question
2:RAG | I added my project notes
```

A reply uses `layer:KEY` for each station and needs 3–20 recognized stations. The title and `| note` captions are optional. Titles are limited to 40 characters and notes to 60.

Your AITI combines four depth ranks and four ways of working with AI. The result shows how far your route reached, how many layers it crossed, and related stars you have yet to visit. You can adjust which stars count, save a poster, or choose **Play my route** or **Admire my route** to see it on the sphere.

**Privacy and sharing.** The sphere processes your reply in the browser and keeps the draft and result in the current tab’s session. You choose what to send to your AI. If you share a route, the title, stations, and notes go into the link’s `#route=` fragment. Anyone with the link can read that information, and browsers omit the fragment from server requests. If the link reaches 1,800 characters, shorten the notes or remove a station and try again.

## The boundaries of this map

This is not an encyclopedia that attempts to exhaust the field of AI.

The eight-layer structure is neither the only valid classification nor a learning sequence from elementary to advanced. The author path records one person's experience and does not stand for every way of understanding AI.

The interface distinguishes established concepts, authorial interpretations, and boundary propositions. References support definitions and traceability; they do not imply that every authorial judgment is an academic consensus.

## Why it is open source

I want AI Cognition Sphere to offer, first of all, a sense of direction.

For someone just beginning to explore AI, this is not a standard curriculum but a map that can be seen from a distance. Today's tools and visible capabilities are only the surface. Farther inward are models, systems, actions in the physical world, failure conditions, foundational theory, and questions that remain open at the boundary.

You do not need to understand the entire map at once. It is already useful to see that these questions exist and to gain a rough sense of where you are standing.

For people who have gone deeply into a particular direction, I hope the map can become a place to share experience and disagreement. Your path might begin with code, products, research, art, robotics, or philosophy. It might look nothing like mine.

No single person can draw a complete map of AI. I am opening the project so this structure can be inspected, challenged, and extended.

Its growth should not be measured only by the number of nodes. The concepts should become more precise, the relations more trustworthy, different paths easier to see, and the unknown boundary more honestly preserved.

> Give those who are setting out a sense of direction, and let those who have travelled farther leave their own signposts.

## Contribute your path

If your work with, construction of, or research into AI has led you to a different understanding, you are welcome to share your path:

- Where did you begin?
- Which questions did you pass through?
- When did your judgment change?
- Where did you finally encounter a boundary?

You can also correct a concept, add a source, or propose a different relation between concepts.

Open sourcing this project is not an attempt to make everyone accept the same map. It is an attempt to make different experiences visible, comparable, and discussable.

You can share a personal route from its constellation card. To propose a path or a structural change for inclusion in the project, see [CONTRIBUTING.md](CONTRIBUTING.md).

Contributors may use AI tools, but remain responsible for the accuracy, sourcing, and licensing of their submissions. Large batches of AI-generated material will not be merged without line-by-line review.

## Code and structure

The project keeps its cognitive content, 3D scene, and interface state separate:

- `app/cognition-model.ts` — cognitive layers, concept nodes, and semantic relations.
- `app/concept-notes.ts` — concept explanations, editorial status, and questions to carry forward.
- `app/concept-sources.ts` — reference sources.
- `app/cognition-tour.ts` and `app/route-tour.ts` — the author path and the camera timeline used by both author and personal tours.
- `app/personal-route.ts` and `app/route-archetype.ts` — route text, share links, and the route types shown on constellation cards.
- `app/aiti-flow.tsx` and `app/aiti.ts` — the visitor’s assessment flow, route reading, and nearby stars.
- `app/use-sphere-scene.ts` — 3D scene, camera, and animation lifecycle.
- `app/sphere-experience.tsx` — interface state and interaction entry points.
- `app/readable-index.tsx` and `app/read/` — the readable index, sharing the same content model as the sphere.

This separation allows the cognitive structure to be reviewed independently, the visual implementation to evolve, and the complete content to remain readable without WebGL.

## Current version

The latest tagged release is `v2.0.0`. The development build adds the AITI visitor experience and the flowing relation web. [Changelog](CHANGELOG.md)

The primary experience is designed for a large desktop browser. It is an interactive authored work first, while also providing a readable index, a universal offline edition, and automated verification.

## Run locally

Requires Node.js `^22.13.0` or `>=24`.

```bash
npm ci
npm run dev
```

Run the complete verification suite:

```bash
npm run verify
```

Verification includes linting, type checking, a production build, artifact validation, standalone offline builds, and automated tests.

Build the self-contained sphere and readable index:

```bash
npm run build:offline
```

Assemble the universal offline release folder:

```bash
npm run package:offline
```

## Author and AI collaboration

AI Cognition Sphere was initiated, designed, and is maintained by [Flynn](https://github.com/dalaofei1154).

AI assisted with concept organization, source checking, code collaboration, and language editing. The author remains responsible for the structural choices, author path, editorial judgments, and final publication.

## License

- Software code is released under the [MIT License](LICENSES/MIT.txt).
- Original concept arrangement, writing, and visual content are released under [CC BY 4.0](LICENSES/CC-BY-4.0.txt).
- “AI Cognition Sphere,” “AI 认知边界球体,” and the project marks remain reserved to the author; see [TRADEMARKS.md](TRADEMARKS.md).

See [LICENSE.md](LICENSE.md) for the full licensing boundary and [CONTRIBUTING.md](CONTRIBUTING.md) for contribution terms.
