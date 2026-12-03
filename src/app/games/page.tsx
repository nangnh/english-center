import type { Metadata } from "next";
import { GamesHubClient } from "@/components/games/GamesHubClient";

export const metadata: Metadata = {
  title: "Góc chơi — English Garden",
  description: "Trò chơi 60 giây ôn từ và câu của các bài đã học. Kỷ lục chỉ lưu trên thiết bị này.",
};

export default function GamesPage() {
  return <GamesHubClient />;
}
