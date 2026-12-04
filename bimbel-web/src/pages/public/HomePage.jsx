import PageMeta from "@/components/layout/PageMeta";
import HeroSection from "../../components/public/HeroSection";
import FeatureSection from "../../components/public/FeatureSection";
import HowItWorksSection from "../../components/public/HowItWorksSection";
import PackageSection from "../../components/public/PackageSection";
import ActivitySection from "../../components/public/ActivitySection";
import ArticleSection from "../../components/public/ArticleSection";
import TestimonialSection from "../../components/public/TestimonialSection";
import FaqSection from "../../components/public/FaqSection";
import CallToActionSection from "../../components/public/CallToActionSection";

export default function HomePage() {
  return (
    <>
    <PageMeta description="Bimbingan belajar SD, SMP, dan SMA di Kraksaan: kelas gedung, home visit, dan online. Daftar sekarang." />
    <HeroSection />
    <FeatureSection />
    <HowItWorksSection />
    <PackageSection />
    <ActivitySection />
    <ArticleSection />
    <TestimonialSection />
    <FaqSection />
    <CallToActionSection />
    </>
  );
}