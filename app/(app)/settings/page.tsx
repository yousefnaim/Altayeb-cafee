"use client";

import { ResetDataModal } from "@/components/ResetDataModal";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { AlertTriangle, Trash2 } from "lucide-react";
import { useState } from "react";

export default function SettingsPage() {
  const [resetOpen, setResetOpen] = useState(false);

  return (
    <div className="space-y-5 max-w-2xl">
      <Card className="border-danger/40">
        <CardHeader className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-[var(--radius)] bg-danger-bg text-danger flex items-center justify-center shrink-0">
            <AlertTriangle size={19} />
          </span>
          <CardTitle className="text-danger">منطقة الخطر</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <div className="font-bold text-foreground mb-1">حذف البيانات</div>
            <p className="text-sm text-muted-foreground leading-relaxed">
              بيمسح الفواتير والديون والزبائن وشحنات الرصيد وسجل الوارد والمواد
              الخام — بداية سنة جديدة من الصفر. المنتجات والفئات بتضل زي ما هي
              فما بتحتاج تعيد إدخالها.
            </p>
          </div>
          <Button variant="danger" onClick={() => setResetOpen(true)}>
            <Trash2 size={16} />
            حذف البيانات
          </Button>
        </CardContent>
      </Card>

      <ResetDataModal open={resetOpen} onClose={() => setResetOpen(false)} />
    </div>
  );
}
