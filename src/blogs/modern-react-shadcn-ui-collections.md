---
title: "21 shadcn/ui Component Libraries and Blocks, Free and Paid"
date: "2026-01-03"
updated: "2026-12-23"
excerpt: "A checked list of 21 shadcn/ui component libraries, block collections and registries for React and Tailwind: what each one is for, what is really open source, and what costs money."
description: "21 shadcn/ui component libraries, blocks and registries for React and Tailwind, sorted by use: which are open source, which are paid, and how to install them."
slug: "modern-react-shadcn-ui-collections"
tags: ["react", "shadcn", "tailwind", "ui-components", "web-design"]
---

**shadcn/ui** gives you buttons, dialogs and forms, and you own the code. It does not give you a hero section, a pricing page or an animated background. That is what the libraries below are for.

Every link, licence and price here was checked on **23 December 2026**. Several had changed since I first published this list in January: three had moved or been renamed, one had stopped selling, and one domain was up for sale, so I removed it.

## The short answer

- **Animated components, free:** Magic UI, SmoothUI or Cult UI. All three are MIT licensed.
- **App interfaces and forms, free:** coss ui or Kibo UI.
- **Landing page blocks:** Tailark or Blocks.so for free, Shadcnblocks or Aceternity UI Pro if you want a bigger paid set.
- **AI chat interfaces:** HextaUI.
- **Just browsing:** 21st.dev, or the [official registry directory](https://ui.shadcn.com/docs/directory).

## How to install from a shadcn registry

Most of these are registries, so you install one component at a time with the shadcn CLI, and the source lands in your project:

```bash
npx shadcn@latest add @magicui/marquee
```

The part after `@` is the registry's name, and the part after `/` is the component. I give the registry name below for every library in the official directory. Paid registries usually need a licence key too, which their docs explain.

---

## Animated components

### 1. Magic UI
- **Site**: [magicui.design](https://magicui.design)
- **Best for**: Animated components and effects for landing pages.
- **Licence**: Open source (MIT), with paid templates.
- **Registry**: `@magicui`
- **GitHub**: [magicuidesign/magicui](https://github.com/magicuidesign/magicui)

### 2. React Bits
- **Site**: [reactbits.dev](https://reactbits.dev)
- **Best for**: Animated text, backgrounds and sections.
- **Licence**: MIT plus the Commons Clause. You can use it in your app or website, but read the licence before you resell the components themselves.
- **Registry**: `@react-bits`
- **GitHub**: [DavidHDev/react-bits](https://github.com/DavidHDev/react-bits)

### 3. SmoothUI
- **Site**: [smoothui.dev](https://smoothui.dev)
- **Best for**: Interface components with smooth Motion animations.
- **Licence**: Open source (MIT).
- **Registry**: `@smoothui`
- **GitHub**: [educlopez/smoothui](https://github.com/educlopez/smoothui)

### 4. Cult UI
- **Site**: [cult-ui.com](https://www.cult-ui.com)
- **Best for**: Animated components for design engineers.
- **Licence**: Open source (MIT).
- **Registry**: `@cult-ui`
- **GitHub**: [nolly-studio/cult-ui](https://github.com/nolly-studio/cult-ui)
- **What changed**: Cult UI Pro is no longer sold. Its 58 components are now in the free library, and existing buyers keep their access.

### 5. Aceternity UI
- **Sites**: [Free](https://ui.aceternity.com) | [Pro](https://ui.aceternity.com/pro)
- **Best for**: Showy landing page sections and effects.
- **Licence**: Free components to copy and paste. Pro blocks and templates are paid.
- **Registry**: `@aceternity`

### 6. Skiper UI
- **Site**: [skiper-ui.com](https://skiper-ui.com)
- **Best for**: Uncommon interactions and animations.
- **Licence**: Some free components. The premium set is a one-time $129.
- **Registry**: `@skiper-ui`

---

## Components for real app interfaces

### 7. coss ui (Origin UI)
- **Sites**: [coss ui](https://coss.com/ui) | [Origin for React](https://coss.com/origin) | [Origin for Vue](https://www.originui-vue.com)
- **Best for**: Accessible app components. The team uses them to build Cal.com.
- **Licence**: Open source (MIT).
- **Registry**: `@coss`
- **GitHub**: [cosscom/ui](https://github.com/cosscom/ui)
- **What changed**: The Origin UI repository now redirects to coss ui, which is built on Base UI. The Origin components are still online.

### 8. Kibo UI
- **Site**: [kibo-ui.com](https://www.kibo-ui.com)
- **Best for**: Composable components that go further than the shadcn/ui basics.
- **Licence**: Open source (MIT).
- **Registry**: `@kibo-ui`
- **GitHub**: [shadcnblocks/kibo](https://github.com/shadcnblocks/kibo)

### 9. HextaUI
- **Site**: [hextaui.com](https://hextaui.com)
- **Best for**: AI chat screens, with streaming, tool calls, voice and agent states.
- **Licence**: Open source components (MIT). Pro blocks are a one-time $49 for one developer.
- **Registry**: `@hextaui`
- **GitHub**: [preetsuthar17/hextaui](https://github.com/preetsuthar17/hextaui)

### 10. Kitze UI
- **Site**: [ui.kitze.io](https://ui.kitze.io)
- **Best for**: Dialogs, menus, forms and pickers that behave the same on desktop and mobile.
- **Built on**: shadcn and Base UI.

### 11. 8bitcn
- **Site**: [8bitcn.com](https://www.8bitcn.com)
- **Best for**: Retro, 8-bit styled components and game-like interfaces.
- **Licence**: Open source (MIT).
- **Registry**: `@8bitcn`
- **GitHub**: [TheOrcDev/8bitcn-ui](https://github.com/TheOrcDev/8bitcn-ui)

---

## Blocks and templates

### 12. Blocks.so
- **Site**: [blocks.so](https://blocks.so)
- **Best for**: More than 60 clean, free blocks for apps.
- **Licence**: Open source (MIT).
- **Registry**: `@blocks-so`
- **GitHub**: [ephraimduncan/blocks](https://github.com/ephraimduncan/blocks)

### 13. Tailark
- **Sites**: [tailark.com](https://tailark.com) | [Pro](https://pro.tailark.com)
- **Best for**: Marketing pages.
- **Licence**: The free blocks are open source (MIT). Pro is a one-time payment, from $249.
- **Registry**: `@tailark`
- **GitHub**: [tailark/blocks](https://github.com/tailark/blocks)

### 14. Shadcnblocks
- **Site**: [shadcnblocks.com](https://www.shadcnblocks.com/)
- **Best for**: A large set of marketing blocks and templates.
- **Licence**: Paid, with a [free set of blocks](https://shadcnblocks.com/blocks/free).
- **Registry**: `@shadcnblocks` ([CLI docs](https://docs.shadcnblocks.com/blocks/shadcn-cli/))
- **GitHub**: [shadcnblocks/shadcn-ui-blocks](https://github.com/shadcnblocks/shadcn-ui-blocks) (the free blocks)

### 15. Shadcn Studio
- **Site**: [shadcnstudio.com](https://shadcnstudio.com)
- **Best for**: Blocks and templates together with a theme generator.
- **Licence**: A free tier, then a paid plan.
- **Registry**: `@shadcn-studio`
- **GitHub**: [shadcnstudio/shadcn-studio](https://github.com/shadcnstudio/shadcn-studio)

### 16. shadcndesign Pro Blocks
- **Site**: [shadcndesign.com/pro-blocks](https://www.shadcndesign.com/pro-blocks)
- **Best for**: Teams that design in Figma first. Every block comes in Figma and React.
- **Licence**: Paid. 60 of the 437 blocks are free.
- **Registry**: `@shadcndesign`

### 17. shadcncraft
- **Site**: [shadcncraft.com](https://shadcncraft.com)
- **Best for**: Blocks and full apps, set up so coding agents can install them.
- **Licence**: Paid once, with a free tier.
- **Registry**: `@shadcncraft`
- **What changed**: It used to be called Shadcraft.

### 18. Calm UI
- **Site**: [calmui.dev](https://calmui.dev)
- **Best for**: Customised shadcn/ui components and blocks to copy and paste.
- **Licence**: Open source (MIT).
- **Registry**: `@calmui`
- **GitHub**: [akash3444/calmui](https://github.com/akash3444/calmui)
- **What changed**: It used to be shadcnui-blocks.com.

### 19. Solace UI
- **Site**: [solaceui.com](https://www.solaceui.com)
- **Best for**: Marketing page sections and templates for Next.js.
- **Registry**: `@solaceui`

### 20. components.work
- **Site**: [components.work](https://components.work)
- **Best for**: Simple heroes, features, pricing tables, headers and footers for Next.js, by Bridger Tower.

---

## Marketplace

### 21. 21st.dev
- **Site**: [21st.dev](https://21st.dev)
- **Best for**: Browsing components from many authors in one place, with live previews.
- **GitHub**: [serafimcloud/21st](https://github.com/serafimcloud/21st) (MIT)

---

## Before you add one

**Check the licence, not the word "free".** React Bits and Magic UI both cost nothing, but their licences are different. If you sell templates or a component kit, that difference matters.

**Check what it is built on.** Some libraries now use Base UI instead of Radix. Mixing them works, but you end up with two sets of primitives in one app.

**Animation has a cost.** One animated hero is a nice touch. Five on one page can slow down a cheap phone. Test on one before you ship.

**You own the code.** That is the point of shadcn/ui, and it also means updates don't arrive by themselves. Keep the number of registries small.

I build with React, Next.js and shadcn/ui, and you can see the results on my [projects page](/projects/). If a link here has gone stale, [tell me](/contact/) and I'll fix it.
