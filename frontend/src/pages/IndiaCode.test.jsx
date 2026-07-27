import { renderToStaticMarkup } from "react-dom/server";
import IndiaCode from "./IndiaCode";

test("embeds the India Code homepage with an accessible title", () => {
  const markup = renderToStaticMarkup(<IndiaCode />);

  expect(markup).toContain('src="https://www.indiacode.nic.in/"');
  expect(markup).toContain('title="India Code legal reference"');
});
