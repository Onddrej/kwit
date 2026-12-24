import { Landing, landingMetadata } from "@/components/landing/Landing";

export const metadata = landingMetadata("en");

export default function Page() {
  return <Landing lang="en" />;
}
