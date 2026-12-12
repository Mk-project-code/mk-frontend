import Head from "next/head";
import { DollarSign } from "lucide-react";
import BrandShell from "@/components/BrandShell";
import EmptyState from "@/components/EmptyState";
import { requireBrand } from "@/lib/brandAuth";

export default function BrandPayoutsPage({ brand }) {
  return (
    <BrandShell brand={brand}>
      <Head>
        <title>Programs & Payouts | MontKailash brand portal</title>
      </Head>
      <EmptyState
        icon={DollarSign}
        title="Coming soon"
        description="Your current program rate, next payout date and statements will show up here."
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
