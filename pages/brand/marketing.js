import Head from "next/head";
import { Megaphone } from "lucide-react";
import BrandShell from "@/components/BrandShell";
import EmptyState from "@/components/EmptyState";
import { requireBrand } from "@/lib/brandAuth";

export default function BrandMarketingPage({ brand }) {
  return (
    <BrandShell brand={brand}>
      <Head>
        <title>Marketing & Events | MontKailash brand portal</title>
      </Head>
      <EmptyState
        icon={Megaphone}
        title="Coming soon"
        description="Submitting a campaign, event or pop-up request will be possible here."
        actionHref="/brand"
        actionLabel="Back to Home"
      />
    </BrandShell>
  );
}

export async function getServerSideProps({ req }) {
  const guard = await requireBrand(req);
  if (guard.redirect) return guard;
  return { props: { brand: guard.brand } };
}
