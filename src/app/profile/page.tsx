import type { Metadata } from "next";
import Header from "@/components/Header";
import ProfileForm from "@/components/profile/ProfileForm";

export const metadata: Metadata = { title: "Your profile · Trip-Planner" };

export default function ProfilePage() {
  return (
    <>
      <Header />
      <ProfileForm />
    </>
  );
}
