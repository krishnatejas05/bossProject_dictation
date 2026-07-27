import { INDIA_CODE_LINK } from "../constants/indiaCode";

test("opens India Code in a new browser tab", () => {
  expect(INDIA_CODE_LINK).toEqual(expect.objectContaining({
    label: "India Code",
    href: "https://www.indiacode.nic.in/",
    target: "_blank",
    rel: "noopener noreferrer",
  }));
});
