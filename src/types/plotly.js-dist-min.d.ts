declare module "plotly.js-dist-min" {
  import type { Config, Data, Layout, PlotlyHTMLElement } from "plotly.js";
  const Plotly: {
    react(
      root: string | HTMLElement | PlotlyHTMLElement,
      data: Data[],
      layout?: Partial<Layout>,
      config?: Partial<Config>
    ): Promise<PlotlyHTMLElement>;
    purge(root: string | HTMLElement | PlotlyHTMLElement): void;
  };
  export default Plotly;
}
