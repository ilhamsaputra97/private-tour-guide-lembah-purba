import {
  HeroSection,
  PrivateGuideSpotlight,
  WhySection,
  PackageComparisonSection,
  RouteSection,
  SafetySection,
  FAQSection,
  BookingSection,
} from "@/components/home"

export default function HomePage() {
  return (
    <main className="min-h-screen">
      <HeroSection />
      <PrivateGuideSpotlight />
      <WhySection />
      <PackageComparisonSection />
      <RouteSection />
      <SafetySection />
      <FAQSection />
      <BookingSection />
    </main>
  )
}
