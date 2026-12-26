import prisma from "@repo/lib/prisma/prisma";
import cron from "node-cron";

cron.schedule("0 * * * *", async () => {
    try {
        const count = await prisma.products.count({
            where: {
                isDeleted: true,
                deletedAt: {
                    lte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // 30 days ago
                },
            },
        });
        if (count) console.info("Products pending retention review:", count);
    } catch (error) {
        console.error("Error while counting products:", error);
    }
});