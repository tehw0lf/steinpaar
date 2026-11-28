<script lang="ts">
  const COLORS = ["#ffc95c", "#8fd3ff", "#ff7a6b", "#fff1c9"];
  const bulbs = Array.from({ length: 16 }, (_, i) => COLORS[i % COLORS.length]);
</script>

<div class="garland" aria-hidden="true" data-testid="garland">
  {#each bulbs as color, i (i)}
    <span style:--bulb={color} style:--delay="{(i * 0.37) % 2.4}s"><i></i></span>
  {/each}
</div>

<style>
  .garland {
    display: flex;
    flex: 0 0 auto;
    height: 16px;
    overflow: hidden;
    pointer-events: none;
  }

  /* jedes Feld ist ein Bogen des Kabels mit einer Lampe in der Mitte */
  span {
    position: relative;
    flex: 1;
  }

  span::before {
    content: "";
    position: absolute;
    left: 0;
    right: 0;
    top: -8px;
    height: 13px;
    border-bottom: 1.5px solid var(--wire);
    border-radius: 0 0 50% 50%;
  }

  i {
    position: absolute;
    left: calc(50% - 3.5px);
    top: 5px;
    width: 7px;
    height: 10px;
    border-radius: 45% 45% 50% 50%;
    background: var(--bulb);
    box-shadow: 0 0 8px 2px color-mix(in srgb, var(--bulb) 70%, transparent);
    animation: twinkle 2.4s ease-in-out var(--delay) infinite;
  }

  @keyframes twinkle {
    50% {
      opacity: 0.5;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    i {
      animation: none;
    }
  }
</style>
