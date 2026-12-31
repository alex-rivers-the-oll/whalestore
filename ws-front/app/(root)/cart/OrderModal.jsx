"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { toast } from "sonner";
import { axiosClient } from "@/http/axios";
import { useProductStore } from "@/components/store/use-product";
import { useRouter } from "next/navigation";
import { useOrder } from "@/components/store/use-order";
import PickupChoice, { usePickupPoint } from '@/components/shared/pickup-choice'
import { useState } from "react";
import { styles } from "@/components/helpers/helpers";
import { CheckCircle2 } from "lucide-react";

// ✅ umumiy helper (component ichida yuqoriga qo'yib qo'yaqol)
const getCartItemPrice = (item) => {
  // store’dagi kabi: avval simtype price, keyin variant price
  const simPrice = item?.selectedSimtype?.price;
  const varPrice = item?.selectedVariant?.price;

  // ehtiyot uchun Number() va fallback
  return Number(simPrice ?? varPrice ?? 0) || 0;
};

// --- Schema ---
const schema = z.object({
  fio: z.string().min(1, "Введите ФИО"),
  email: z.string().email("Введите корректный Email"),
  phone: z.string()
    .min(1, "Введите телефон")
    .regex(/^\+7\d{10}$/, "Введите корректный телефон в формате +7XXXXXXXXXX"),
  deliveryType: z.enum(["delivery", "pickup"], {
    required_error: "Выберите способ получения",
  }),
  address: z.string().optional(),
}).refine((data) => {
  if (data.deliveryType === "delivery") {
    return data.address && data.address.trim().length > 0;
  }
  return true;
}, {
  message: "Введите адрес доставки",
  path: ["address"],
});

export function OrderModal() {
  const { isOpen, close, deltype } = useOrder();
  const { selectedProducts, clearAll } = useProductStore();
  const router = useRouter();
  const pickup = usePickupPoint()
  const [isLoading, setIsLoading] = useState(false);

  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      fio: "",
      email: "",
      phone: "",
      deliveryType: "delivery",
      address: "",
    },
    mode: "onChange", // ✅ Важно: валидация при каждом изменении
  });

  const watchDeliveryType = form.watch("deliveryType");
  const watchedFields = form.watch(); // ✅ Отслеживаем все поля

  // ✅ Функция проверки валидности формы
  const isFormValid = () => {
    const values = watchedFields;
    
    // Проверка обязательных полей
    const isFioValid = values.fio?.trim().length >= 1;
    const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email || "");
    const isPhoneValid = /^\+7\d{10}$/.test(values.phone || "");
    
    // Проверка адреса (только если выбран способ доставки)
    let isAddressValid = values.deliveryType !== "pickup" || Boolean(pickup);
    if (values.deliveryType === "delivery") {
      isAddressValid = values.address?.trim().length >= 1;
    }
    
    return isFioValid && isEmailValid && isPhoneValid && isAddressValid;
  };

  const onSubmit = async (values) => {
    // ✅ Дополнительная проверка перед отправкой
    if (!isFormValid()) {
      toast.error("Пожалуйста, заполните все обязательные поля корректно");
      return;
    }

    try {
      setIsLoading(true);

      // ✅ Smartwatchlar uchun variant ma'lumotlarini to'g'ri formatda tayyorlash
      const formattedProducts = selectedProducts.map(item => {
        const isSmartwatch = item.product?.category?.id == 6;

        return {
          ...item,
          // Variant ma'lumotlarini to'g'ri formatda saqlash
          variantInfo: {
            memory: isSmartwatch ? null : item.selectedVariant?.memory?.name,
            color: item.selectedColor?.name,
            diagonal: isSmartwatch ? item.selectedVariant?.diagonal : null,
            size: isSmartwatch ? item.selectedVariant?.size : null,
            simType: item.selectedSimtype?.simType?.name,
          }
        };
      });

      const total = formattedProducts.reduce((acc, item) => {
        const price = getCartItemPrice(item);
        const count = Number(item?.count) || 0;
        return acc + price * count;
      }, 0);

      const data = {
        products: formattedProducts,
        totalPrice: total,
        fio: values.fio,
        email: values.email,
        phone: values.phone,
        address: values.deliveryType === "delivery" ? values.address : `Самовывоз — ${pickup.address}`,
        // Variant ma'lumotlarini ham yuborish
        variantDetails: formattedProducts.map(item => ({
          productTitle: item.product?.title,
          count: item.count,
          price: getCartItemPrice(item),
          variantInfo: item.variantInfo
        }))
      };

      await axiosClient.post(`/product/send-order4`, data);

      toast.success("Заказ успешно отправлен!");
      clearAll();
      close();
      router.push("/thank-you?type=order");
      setIsLoading(false);
    } catch (error) {
      setIsLoading(false);
      toast.error("Ошибка при отправке заказа");
    }
  };

  const handleOpenChange = (open) => {
    if (!open) {
      close();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogContent
        className="
          w-[95%] max-w-[550px]
          rounded-2xl
          px-5 py-7 sm:px-8 sm:py-8 max-h-[90vh]
          overflow-y-scroll
        "
      >
        <DialogHeader>
          <DialogTitle className="text-2xl font-semibold text-center">
                Оформление заказа
              </DialogTitle>
              <DialogDescription className="text-center text-gray-500 mt-1">
                Укажите свои данные для оформления заказа.
              </DialogDescription>
            </DialogHeader>

        {/* ✅ Order details ko'rsatish */}
        <div className="border-t border-b py-3">
          <h3 className="font-semibold mb-2">Ваш заказ:</h3>
          {selectedProducts.map((item, index) => {
            const isSmartwatch = item.product?.category?.id == 6;

            return (
              <div key={index} className="mb-3 pb-2 border-b">
                <p className="font-medium">{item.product?.title}</p>
                <div className="text-sm text-gray-600">
                  <p>Количество: {item.count} шт.</p>
                  {isSmartwatch ? (
                    <>
                      <p>Диагональ: {item.selectedVariant?.diagonal || "Не указано"}</p>
                      <p>Размер: {item.selectedVariant?.size || "Не указано"}</p>
                    </>
                  ) : (
                    <>
                      <p>Память: {item.selectedVariant?.memory?.name || "Не указано"}</p>
                      <p>Тип SIM: {item.selectedSimtype?.simType?.name || "Не указано"}</p>
                    </>
                  )}
                  <p>Цвет: {item.selectedColor?.name || "Не указано"}</p>
                  <p className="font-medium">
                    Цена: {getCartItemPrice(item).toLocaleString()} ₽
                  </p>
                </div>
              </div>
            );
          })}

          <div className="font-bold text-lg text-right mt-3">
            Итого: {selectedProducts.reduce((acc, item) => {
              const price = getCartItemPrice(item);
              const count = Number(item?.count) || 0;
              return acc + price * count;
            }, 0).toLocaleString()} ₽
          </div>
        </div>

        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="space-y-4 mt-5 text-sm"
        >
          <Input 
            placeholder="ФИО *" 
            {...form.register("fio")} 
            className={form.formState.errors.fio ? "border-red-500" : ""}
          />
          {form.formState.errors.fio && (
            <p className="text-xs text-red-500">
              {form.formState.errors.fio.message}
            </p>
          )}

          <Input 
            placeholder="Email *" 
            {...form.register("email")}
            className={form.formState.errors.email ? "border-red-500" : ""}
          />
          {form.formState.errors.email && (
            <p className="text-xs text-red-500">
              {form.formState.errors.email.message}
            </p>
          )}

          <Input 
            placeholder="Телефон *" 
            {...form.register("phone")}
            className={form.formState.errors.phone ? "border-red-500" : ""}
          />
          {form.formState.errors.phone && (
            <p className="text-xs text-red-500">
              {form.formState.errors.phone.message}
            </p>
          )}

          <div className="space-y-3">
            <p className="text-sm font-medium">Способ получения *</p>
            <RadioGroup
              onValueChange={(value) => form.setValue("deliveryType", value)}
              defaultValue="delivery"
              className="flex flex-col space-y-2"
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="delivery" id="delivery" />
                <Label htmlFor="delivery" className="cursor-pointer">
                  Доставка
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="pickup" id="pickup" />
                <Label htmlFor="pickup" className="cursor-pointer">
                  Самовывоз
                </Label>
              </div>
            </RadioGroup>
            {form.formState.errors.deliveryType && (
              <p className="text-xs text-red-500">
                {form.formState.errors.deliveryType.message}
              </p>
            )}
          </div>

          {watchDeliveryType === "delivery" && (
            <>
              <Input 
                placeholder="Адрес доставки *" 
                {...form.register("address")}
                className={form.formState.errors.address ? "border-red-500" : ""}
              />
              {form.formState.errors.address && (
                <p className="text-xs text-red-500">
                  {form.formState.errors.address.message}
                </p>
              )}
            </>
          )}

          {watchDeliveryType === "pickup" && (
            <div className="p-3 bg-gray-50 rounded-md text-sm">
              <p className="font-medium">Самовывоз</p>
              <PickupChoice />
              <p className="text-gray-600 mt-1">

                Телефон для справок: +7 (967) 536-89-03
              </p>
            </div>
          )}

          {/* ✅ Кнопка НЕАКТИВНА пока форма не валидна */}
          <Button
            type="submit"
            disabled={isLoading || !isFormValid()}
            className={`w-full bg-[#71829A] hover:bg-[#26486C] text-white h-11 text-base mt-4 ${styles.active} ${
              (!isFormValid() && !isLoading) ? "opacity-50 cursor-not-allowed" : ""
            }`}
          >
            {isLoading ? "Загрузка..." : "Оформить заказ"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}