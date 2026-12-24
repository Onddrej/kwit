import { ogImage, ogSize } from "@/lib/ogImage";

export const alt = "Kwit, zdieľanie skupinových výdavkov";
export const size = ogSize;
export const contentType = "image/png";

export default function OgImage() {
  return ogImage("Zdieľanie skupinových výdavkov");
}
