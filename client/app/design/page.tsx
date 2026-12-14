import { notFound } from "next/navigation";
import StyleGuide from "./StyleGuide";

export default function DesignPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <StyleGuide />;
}
