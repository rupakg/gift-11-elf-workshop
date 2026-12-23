import { gift, config } from "../lib/gift";
import { HeroArt } from "../components/Art";
import Workshop from "../components/Workshop";
import ShareButton from "../components/ShareButton";

export default function Page() {
  return (
    <>
      <section className="hero">
        <div className="hero-text">
          <p className="eyebrow">{config.seriesName}</p>
          <h1 className="fx-fade-rise">{gift.name}</h1>
          <p className="lead fx-fade-rise" style={{ ["--i" as string]: 1 }}>
            Watch one gift order move through a small workshop with four roles. It is a friendly way to see how multi-agent AI workflows split work between a planner, workers, a checker and delivery.
          </p>
        </div>
        <div className="hero-art fx-fade-rise" style={{ ["--i" as string]: 2 }}><HeroArt /></div>
      </section>
      <Workshop />
      <ShareButton title={gift.name} />
    </>
  );
}
