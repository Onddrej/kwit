import { ogImage, ogSize } from "@/lib/ogImage";

export const alt = "Kwit, aplikácia na skupinové výdavky";
export const size = ogSize;
export const contentType = "image/png";

export default function OgImage() {
  return ogImage("Zdieľanie skupinových výdavkov");
}
