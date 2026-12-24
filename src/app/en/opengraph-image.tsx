import { ogImage, ogSize } from "@/lib/ogImage";

export const alt = "Kwit, the group expense app";
export const size = ogSize;
export const contentType = "image/png";

export default function OgImage() {
  return ogImage("Split group expenses");
}
