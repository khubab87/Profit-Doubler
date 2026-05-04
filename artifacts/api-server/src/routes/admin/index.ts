import { Router, type IRouter } from "express";
import authRouter from "./auth";
import statsRouter from "./stats";
import usersRouter from "./users";
import depositsRouter from "./deposits";
import withdrawalsRouter from "./withdrawals";
import plansRouter from "./plans";
import paymentMethodsRouter from "./paymentMethods";
import promotionsRouter from "./promotions";
import ticketsRouter from "./tickets";
import settingsRouter from "./settings";
import kycRouter from "./kyc";
import withdrawalNetworksRouter from "./withdrawalNetworks";
import popupsRouter from "./popups";
import newsRouter from "./news";

const router: IRouter = Router();

router.use(authRouter);
router.use(statsRouter);
router.use(usersRouter);
router.use(depositsRouter);
router.use(withdrawalsRouter);
router.use(plansRouter);
router.use(paymentMethodsRouter);
router.use(promotionsRouter);
router.use(ticketsRouter);
router.use(settingsRouter);
router.use(kycRouter);
router.use(withdrawalNetworksRouter);
router.use(popupsRouter);
router.use(newsRouter);

export default router;
