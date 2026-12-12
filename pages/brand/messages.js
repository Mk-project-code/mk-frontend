import Head from "next/head";
import { Mail } from "lucide-react";
import BrandShell from "@/components/BrandShell";
import EmptyState from "@/components/EmptyState";
import { requireBrand } from "@/lib/brandAuth";

export default function BrandMessagesPage({ brand }) {
  return (
    <BrandShell brand={brand}>
      <Head>
        <title>Messages | MontKailash brand portal</title>
      </Head>
      <EmptyState
        icon={Mail}
        title="Coming soon"
        description="Direct messages with the MontKailash Partner Team will show up here."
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
