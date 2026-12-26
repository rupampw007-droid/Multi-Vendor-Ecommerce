import { NextFunction, Request, Response } from 'express';
import prisma from '@repo/lib/prisma/prisma';
import { ValidationError } from '@repo/error-handler';
import { Prisma } from '@multivendor-ecommerce/generated/prisma/client';

type AdminRequest = Request & { user?: { id: string; name: string; email: string; role: string } };

const accountFilter = (status: unknown, enabled: string, disabled: string) => ({
  OR: [
    ...(status === disabled ? [] : [{ accountState: { isSet: false } }, { accountState: null }]),
    ...(status === enabled ? [] : [{ accountState: disabled }]),
  ],
});

const getPageOptions = (req: Request) => {
  const parsedPage = Number.parseInt(String(req.query.page ?? '1'), 10);
  const parsedLimit = Number.parseInt(
    String(req.query.pageSize ?? req.query.limit ?? '20'),
    10,
  );
  const page = Number.isFinite(parsedPage) ? Math.max(1, parsedPage) : 1;
  const limit = Number.isFinite(parsedLimit)
    ? Math.min(100, Math.max(1, parsedLimit))
    : 20;
  return {
    page,
    limit,
    skip: (page - 1) * limit,
    search: String(req.query.search ?? '').trim(),
    sortDirection: req.query.sortDirection === 'asc' ? 'asc' : 'desc',
  } as const;
};

const paginationMeta = (page: number, limit: number, total: number) => ({
  total,
  currentPage: page,
  totalPages: Math.ceil(total / limit),
});

export const getAdminSession = (req: AdminRequest, res: Response) =>
  res.status(200).json({ success: true, admin: req.user && { id: req.user.id, name: req.user.name, email: req.user.email, role: req.user.role } });

export const getDashboardStats = async (
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const [orders, orderCount, users, sellers] = await Promise.all([
      prisma.orders.aggregate({ where: { status: { notIn: ['Refunded', 'Reversal pending'] } }, _sum: { totalAmount: true } }),
      prisma.orders.count(),
      prisma.users.count({ where: { role: 'user' } }),
      prisma.sellers.count(),
    ]);

    return res.status(200).json({
      success: true,
      revenue: orders._sum.totalAmount ?? 0,
      orders: orderCount,
      users,
      sellers,
    });
  } catch (error) {
    return next(error);
  }
};

export const getAllProducts = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { page, limit, skip, search, sortDirection } = getPageOptions(req);
    const status = String(req.query.status ?? '');
    const where: Prisma.productsWhereInput = {
      isDeleted: false,
      AND: [{ OR: [{ starting_date: null }, { starting_date: { isSet: false } }] }],
      ...(search
        ? {
            OR: [
              { title: { contains: search, mode: 'insensitive' } },
              { category: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(status && ['Active', 'Pending', 'Rejected', 'Draft'].includes(status)
        ? { status: status as 'Active' | 'Pending' | 'Rejected' | 'Draft' }
        : {}),
    };
    const requestedSort = String(req.query.sortBy ?? 'createdAt');
    const sortField =
      requestedSort === 'price'
        ? 'sale_price'
        : requestedSort === 'name'
          ? 'title'
          : ['stock', 'status', 'createdAt'].includes(requestedSort)
            ? requestedSort
            : 'createdAt';
    const orderBy = {
      [sortField === 'price' ? 'sale_price' : 'createdAt']: sortDirection,
    } as Prisma.productsOrderByWithRelationInput;
    const [products, total] = await Promise.all([
      prisma.products.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          Shop: { select: { name: true } },
          images: { select: { url: true }, take: 1 },
        },
      }),
      prisma.products.count({ where }),
    ]);

    return res.status(200).json({
      success: true,
      data: products,
      meta: paginationMeta(page, limit, total),
    });
  } catch (error) {
    return next(error);
  }
};

export const getAllEvents = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { page, limit, skip, search, sortDirection } = getPageOptions(req);
    const status = String(req.query.status ?? '');
    const now = new Date();
    const where: Prisma.productsWhereInput = {
      isDeleted: false,
      AND: [{ starting_date: { not: null } }],
      ...(status === 'Pending' ? { status: 'Pending' as const } : {}),
      ...(search
        ? {
            OR: [
              { title: { contains: search, mode: 'insensitive' } },
              { category: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(status === 'Live'
        ? { starting_date: { lte: now }, ending_date: { gte: now } }
        : status === 'Upcoming'
          ? { starting_date: { gt: now } }
          : status === 'Ended'
            ? { ending_date: { lt: now } }
            : {}),
    };
    const requestedSort = String(req.query.sortBy ?? 'createdAt');
    const sortField =
      requestedSort === 'name'
        ? 'title'
        : requestedSort === 'start'
          ? 'starting_date'
          : requestedSort === 'end'
            ? 'ending_date'
            : 'createdAt';
    const orderBy = {
      [sortField]: sortDirection,
    } as Prisma.productsOrderByWithRelationInput;
    const [events, total] = await Promise.all([
      prisma.products.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: { Shop: { select: { name: true } } },
      }),
      prisma.products.count({ where }),
    ]);
    return res.status(200).json({
      success: true,
      data: events,
      meta: paginationMeta(page, limit, total),
    });
  } catch (error) {
    return next(error);
  }
};

export const getAllAdmins = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { page, limit, skip, search } = getPageOptions(req);
    const where: Prisma.usersWhereInput = {
      role: 'admin',
      AND: [accountFilter(req.query.status, 'Active', 'Disabled')],
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [admins, total] = await Promise.all([
      prisma.users.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: { id: true, name: true, email: true, role: true, accountState: true, createdAt: true },
      }),
      prisma.users.count({ where }),
    ]);
    return res.status(200).json({
      success: true,
      data: admins,
      meta: paginationMeta(page, limit, total),
    });
  } catch (error) {
    return next(error);
  }
};

export const addNewAdmin = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new ValidationError('A valid email is required');
    }

    const existingUser = await prisma.users.findUnique({ where: { email } });
    if (!existingUser) {
      throw new ValidationError(
        'An account with this email must be registered before it can be promoted',
      );
    }
    const admin = await prisma.users.update({
      where: { email },
      data: { role: 'admin' },
      select: { id: true, name: true, email: true, role: true, accountState: true, createdAt: true },
    });
    return res.status(200).json({ success: true, admin });
  } catch (error) {
    return next(error);
  }
};

export const getAllCustomizations = async (
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const config = await prisma.site_config.findFirst();
    return res.status(200).json({
      success: true,
      categories: config?.categories ?? [],
      subCategories: config?.subCategories ?? {},
      logo: config?.logo ?? null,
      banner: config?.banner ?? null,
      banners: config?.banners ?? [],
    });
  } catch (error) {
    return next(error);
  }
};

export const updateCustomizations = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { categories, subCategories, logo, banner, banners } = req.body ?? {};
    if (
      (banners !== undefined && (!Array.isArray(banners) || banners.some(
        item => !item || typeof item.title !== 'string' || typeof item.id !== 'string' || typeof item.image !== 'string'
      ))) ||
      !Array.isArray(categories) ||
      categories.some((category) => typeof category !== 'string') ||
      !subCategories ||
      typeof subCategories !== 'object' ||
      Array.isArray(subCategories) ||
      (logo !== undefined && logo !== null && typeof logo !== 'string') ||
      (banner !== undefined && banner !== null && typeof banner !== 'string')
    ) {
      throw new ValidationError('Customization data is invalid');
    }
    const existing = await prisma.site_config.findFirst();
    const data = {
      categories,
      subCategories: subCategories as Prisma.InputJsonValue,
      ...(logo !== undefined ? { logo } : {}),
      ...(banners !== undefined ? { banners } : {}),
      ...(banner !== undefined ? { banner } : {}),
    };
    const config = existing
      ? await prisma.site_config.update({ where: { id: existing.id }, data })
      : await prisma.site_config.create({
          data: {
            categories,
            subCategories: subCategories as Prisma.InputJsonValue,
            logo: logo ?? null,
            banner: banner ?? null,
            banners: banners ?? [],
          },
        });
    return res.status(200).json({ success: true, config });
  } catch (error) {
    return next(error);
  }
};

export const getAllUsers = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { page, limit, skip, search, sortDirection } = getPageOptions(req);
    const requestedSort = String(req.query.sortBy ?? 'createdAt');
    const sortField =
      requestedSort === 'name' || requestedSort === 'email'
        ? requestedSort
        : 'createdAt';
    const where: Prisma.usersWhereInput = {
      role: 'user',
      AND: [accountFilter(req.query.status, 'Active', 'Blocked')],
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const orderBy = {
      [sortField]: sortDirection,
    } as Prisma.usersOrderByWithRelationInput;
    const [users, total] = await Promise.all([
      prisma.users.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        select: { id: true, name: true, email: true, role: true, accountState: true, createdAt: true },
      }),
      prisma.users.count({ where }),
    ]);
    return res.status(200).json({
      success: true,
      data: users,
      meta: paginationMeta(page, limit, total),
    });
  } catch (error) {
    return next(error);
  }
};

export const getAllSellers = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { page, limit, skip, search, sortDirection } = getPageOptions(req);
    const requestedSort = String(req.query.sortBy ?? 'createdAt');
    const sortField =
      requestedSort === 'name' || requestedSort === 'email'
        ? requestedSort
        : 'createdAt';
    const where: Prisma.sellersWhereInput = search
      ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {};
    where.AND = [accountFilter(req.query.status, 'Approved', 'Suspended')];
    const orderBy = {
      [sortField]: sortDirection,
    } as Prisma.sellersOrderByWithRelationInput;
    const [sellers, total] = await Promise.all([
      prisma.sellers.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        select: {
          id: true, name: true, email: true, accountState: true, createdAt: true,
          shop: {
            select: { id: true, name: true, products: { select: { id: true } } },
          },
        },
      }),
      prisma.sellers.count({ where }),
    ]);
    return res.status(200).json({
      success: true,
      data: sellers,
      meta: paginationMeta(page, limit, total),
    });
  } catch (error) {
    return next(error);
  }
};

// Account removals are reversible archives. Keep financial and order references intact.
export const moderate = async (req: AdminRequest, res: Response, next: NextFunction) => {
  try {
    const { resource, id } = req.params;
    const remove = req.method === 'DELETE';
    const state = req.body?.status;
    if (!/^[a-f0-9]{24}$/i.test(id)) throw new ValidationError('Invalid record ID');
    if (resource === 'products' || resource === 'events') {
      if (!remove && !['Approved', 'Rejected'].includes(state)) throw new ValidationError('Invalid moderation decision');
      const result = await prisma.products.updateMany({
        where: { id, isDeleted: false, ...(!remove ? { status: { not: 'Draft' as const } } : {}) },
        data: remove ? { isDeleted: true, deletedAt: new Date() }
          : { status: state === 'Approved' ? 'Active' : 'Rejected' },
      });
      if (!result.count) throw new ValidationError('Listing unavailable or still a draft');
    } else if (resource === 'users' || resource === 'admins') {
      if (id === req.user?.id) throw new ValidationError('You cannot disable or remove yourself');
      const admin = resource === 'admins';
      if (!remove && !['Active', admin ? 'Disabled' : 'Blocked'].includes(state)) throw new ValidationError('Invalid account status');
      const result = await prisma.users.updateMany({
        where: { id, role: admin ? 'admin' : 'user' },
        data: admin && remove ? { role: 'user', accountState: null }
          : { accountState: remove ? 'Archived' : state === 'Active' ? null : state },
      });
      if (!result.count) throw new ValidationError('Account not found');
    } else if (resource === 'sellers') {
      if (!remove && !['Suspended','Approved'].includes(state)) throw new ValidationError('Invalid seller status');
      await prisma.sellers.update({ where: { id }, data: {
        accountState: remove ? 'Archived' : state === 'Approved' ? null : 'Suspended',
      } });
    } else throw new ValidationError('Unsupported operation');
    res.json({ success: true });
  } catch (error) { next(error); }
};
