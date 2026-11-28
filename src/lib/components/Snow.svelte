<script lang="ts">
  /** `burst`: kurzer Schauer nach einem Sieg, vor allem anderen. */
  let { burst = false }: { burst?: boolean } = $props();

  // Feste Werte statt Zufall: gleich bei jedem Aufbau
  const flakes = $derived(
    Array.from({ length: burst ? 44 : 28 }, (_, i) => ({
      left: (i * 37 + 5) % 100,
      size: 3 + ((i * 7) % 5),
      duration: burst ? 1.6 + ((i * 13) % 10) / 10 : 9 + ((i * 11) % 9),
      delay: burst ? ((i * 17) % 9) / 10 : -((i * 23) % 17),
      drift: ((i * 29) % 11) - 5,
      star: burst && i % 3 === 0,
    })),
  );
</script>

<div class="snow" class:burst aria-hidden="true" data-testid={burst ? "celebration" : "snow"}>
  {#each flakes as flake, i (i)}
    <span
      class:star={flake.star}
      style:left="{flake.left}%"
      style:--size="{flake.size}px"
      style:--drift="{flake.drift}vw"
      style:animation-duration="{flake.duration}s"
      style:animation-delay="{flake.delay}s"
    ></span>
  {/each}
</div>

<style>
  .snow {
    position: fixed;
    inset: 0;
    /* hinter dem Spiel, damit nichts schwerer zu erkennen ist */
    z-index: -1;
    overflow: hidden;
    pointer-events: none;
  }

  .burst {
    z-index: 20000;
  }

  span {
    position: absolute;
    top: -20px;
    width: var(--size);
    height: var(--size);
    border-radius: 50%;
    background: var(--snow);
    animation-name: fall;
    animation-timing-function: linear;
    animation-iteration-count: infinite;
  }

  .burst span {
    animation-iteration-count: 1;
    animation-fill-mode: both;
  }

  span.star {
    width: calc(var(--size) * 3);
    height: calc(var(--size) * 3);
    border-radius: 0;
    background: #ffc95c;
    clip-path: polygon(
      50% 0, 62% 36%, 100% 38%, 69% 61%, 80% 98%, 50% 76%, 20% 98%, 31% 61%, 0 38%, 38% 36%
    );
  }

  @keyframes fall {
    to {
      transform: translate(var(--drift), calc(100vh + 40px));
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .snow {
      display: none;
    }
  }
</style>
