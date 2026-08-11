"use client";

import { toast } from "sonner";
import { Save } from "lucide-react";

import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Avatar } from "@/components/ui/avatar";
import { FormField } from "@/components/admin/profiles/wizard/FormField";

function SaveBar({ label }: { label: string }) {
  return (
    <div className="flex justify-end">
      <Button onClick={() => toast.success(`${label} settings saved`)}>
        <Save className="h-4 w-4" /> Save Changes
      </Button>
    </div>
  );
}

function Grid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">{children}</div>;
}

export default function SettingsPage() {
  return (
    <div className="flex flex-col gap-4">
      <Breadcrumb items={[{ label: "Settings" }]} />
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Settings</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Configure platform-wide settings and integrations.</p>
      </div>

      <Tabs defaultValue="general">
        <TabsList className="w-full sm:w-auto">
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="smtp">SMTP</TabsTrigger>
          <TabsTrigger value="sms">SMS</TabsTrigger>
          <TabsTrigger value="payment">Payment Gateway</TabsTrigger>
          <TabsTrigger value="legal">Social & Legal</TabsTrigger>
        </TabsList>

        <TabsContent value="general">
          <Card>
            <CardHeader><CardTitle>Site Identity</CardTitle><CardDescription>Basic branding and theme</CardDescription></CardHeader>
            <CardContent className="flex flex-col gap-5">
              <div className="flex items-center gap-4">
                <Avatar alt="Logo" fallback="CM" size={64} className="border border-admin-border" />
                <Button variant="outline" size="sm">Upload New Logo</Button>
              </div>
              <Grid>
                <FormField label="Site Name"><Input defaultValue="Community Matrimony" /></FormField>
                <FormField label="Support Email"><Input defaultValue="support@communitymatrimony.com" /></FormField>
                <FormField label="Primary Color"><Input type="color" defaultValue="#6d5ef8" className="h-10 w-full" /></FormField>
                <FormField label="Timezone"><Input defaultValue="Asia/Kolkata" /></FormField>
              </Grid>
              <SaveBar label="General" />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="smtp">
          <Card>
            <CardHeader><CardTitle>SMTP Configuration</CardTitle><CardDescription>Outgoing email server settings</CardDescription></CardHeader>
            <CardContent className="flex flex-col gap-5">
              <Grid>
                <FormField label="SMTP Host"><Input placeholder="smtp.mailprovider.com" /></FormField>
                <FormField label="Port"><Input placeholder="587" /></FormField>
                <FormField label="Username"><Input placeholder="noreply@communitymatrimony.com" /></FormField>
                <FormField label="Password"><Input type="password" placeholder="••••••••" /></FormField>
              </Grid>
              <div className="flex items-center gap-2">
                <Switch defaultChecked /> <span className="text-sm text-zinc-600 dark:text-zinc-300">Use TLS encryption</span>
              </div>
              <SaveBar label="SMTP" />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sms">
          <Card>
            <CardHeader><CardTitle>SMS Gateway</CardTitle><CardDescription>OTP & transactional SMS provider</CardDescription></CardHeader>
            <CardContent className="flex flex-col gap-5">
              <Grid>
                <FormField label="Provider"><Input defaultValue="MSG91" /></FormField>
                <FormField label="Sender ID"><Input placeholder="CMMTRY" /></FormField>
                <FormField label="API Key"><Input type="password" placeholder="••••••••" /></FormField>
                <FormField label="Route"><Input placeholder="Transactional" /></FormField>
              </Grid>
              <SaveBar label="SMS" />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="payment">
          <Card>
            <CardHeader><CardTitle>Payment Gateway</CardTitle><CardDescription>Razorpay / Stripe credentials</CardDescription></CardHeader>
            <CardContent className="flex flex-col gap-5">
              <Grid>
                <FormField label="Gateway"><Input defaultValue="Razorpay" /></FormField>
                <FormField label="Merchant ID"><Input placeholder="merchant_xxxx" /></FormField>
                <FormField label="API Key"><Input type="password" placeholder="••••••••" /></FormField>
                <FormField label="Webhook Secret"><Input type="password" placeholder="••••••••" /></FormField>
              </Grid>
              <div className="flex items-center gap-2">
                <Switch defaultChecked /> <span className="text-sm text-zinc-600 dark:text-zinc-300">Enable test mode</span>
              </div>
              <SaveBar label="Payment Gateway" />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="legal">
          <div className="flex flex-col gap-4">
            <Card>
              <CardHeader><CardTitle>Social Links</CardTitle></CardHeader>
              <CardContent className="flex flex-col gap-5">
                <Grid>
                  <FormField label="Facebook"><Input placeholder="https://facebook.com/…" /></FormField>
                  <FormField label="Instagram"><Input placeholder="https://instagram.com/…" /></FormField>
                  <FormField label="YouTube"><Input placeholder="https://youtube.com/…" /></FormField>
                  <FormField label="Contact Number"><Input placeholder="+91 90000 00000" /></FormField>
                </Grid>
                <SaveBar label="Social" />
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Privacy Policy</CardTitle></CardHeader>
              <CardContent className="flex flex-col gap-4">
                <Textarea className="min-h-32" defaultValue="Update your privacy policy content here…" />
                <SaveBar label="Privacy Policy" />
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Terms & Conditions</CardTitle></CardHeader>
              <CardContent className="flex flex-col gap-4">
                <Textarea className="min-h-32" defaultValue="Update your terms & conditions content here…" />
                <SaveBar label="Terms" />
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
