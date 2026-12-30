import { redirect } from "next/navigation";

// Halaman depan: langsung ke aplikasi. Yang belum masuk diarahkan ke /login oleh middleware.
export default function Home() {
  redirect("/dashboard");
}
