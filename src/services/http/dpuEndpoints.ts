export const DPU_HOST = 'https://dpu.shivinfotech.co.in';

export const DPU = {
 
  settings: '/Login/settings',
  putVillage: '/Login/PutVillage', 
  getVillageId: '/Login/getVillageId', //                    GET    (was /home/getVillageId)
  userReportConfig: '/Login/UserReportConfig', //            GET    (was /home/userReportConfig)
  farmerCollectionDpu: '/Login/FarmerCollectionDpu', //      POST   body { Payload: encrypt({ Id: "7010101,7090812" }) } (was GET ?id=)
  farmerMaster: '/Login/FarmerMaster', //                    POST   (was /home/farmermaster)
  vlccCollection: '/Login/VlccCollection', //                GET    (was /home/VlccCollection)

  collectionBulkQuality: '/Login/collectionbulkquality', //  GET    (was /home/collectionbulkquality)
  farmerMilkEntry: '/Login/FarmerMilkEntry', //              POST   (was /home/FarmerMilkEntry)
  dashboardLinechart: '/Login/dashboardLinechart', //        GET    (was /home/dashboardLinechart)
  topMilkSupplier: '/Login/topMilkSupplier', //              GET    (was /home/topMilkSupplier)
  getFarmerBill: '/Login/getFarmerBill', //                  GET    (was /dairy/dairy/getFarmerBill)
  addUserAccess: '/Login/addUserAccess', //                  POST   (was /dairy/dairy/addUserAccess)
  cleaningReport: '/Login/cleaningReport', //                GET    (was /dairy/dairy/cleaningReport)
  updateFarmerFlag: '/Login/updatefarmerflag', //            GET    (was /dairy/dairy/updatefarmerflag)
  getAccountLedger: '/Login/getaccountledger', //            GET    (was /dairy/dairy/getaccountledger)
  // payment / receipt voucher: body is { payload: "<XOR + base64>" } (same as FarmerSave / DeleteFarmer)
  paymentVoucher: '/Login/paymentvoucher', //                POST   payload (was /dairy/dairy/paymentvoucher)
  paymentVoucherList: '/Login/paymentvoucherlist', //        POST   payload (Postman: GET gives 405) (was /dairy/dairy/paymentvoucherlist)
  paymentVoucherDelete: '/Login/paymentvoucherdelete', //    POST   payload (Postman: DELETE gives 405) (was /dairy/dairy/paymentvoucherdelete)
  // rate
  getRate: '/Login/getRate',
  getRateStatus: '/Login/GetRateStatus',
  showRateWeb: '/Login/ShowRateWeb',
  dpuSyncAsync: '/Login/dpuSyncAsync',
  // collection
  vlcMilkCollection: '/Login/VlcMilkCollection',
  milkCollectionVlc: '/Login/MilkCollectionvlc',
  milkCollection: '/Login/MilkCollection',
  farmerCollection: '/Login/FarmerCollection',
  updateMilkEntry: '/Login/updateMilkEntry',
  farmerCollectionDelete: '/Login/FarmerCollectionDelete',
  // standard deduction
  farmerMasterCN: '/Login/FarmerMasterCN',
  farmerMasterCNEntry: '/Login/FarmerMasterCNEntry',
  farmerMasterVlccDed: '/Login/FarmerMasterVlccDed',
  villageMasterCNEntry: '/Login/VillageMasterCNEntry',
  // deduction entry
  billDeductionDetailsMA: '/Login/billDeductionDetailsMA',
  getBillHead: '/Login/getBillHead',
  addBillDeduction: '/Login/addBillDeduction',
  // farmer bill
  milkBillProcessMA: '/Login/MilkBillProcessMA',
  getMilkBillFreeze: '/Login/GetMilkBillFreeze',
  milkBillPaySummMA: '/Login/MilkBillPaySummMA',
  // settings (Mobile App Settings + DPU Settings) 
  saveDairyMenu: '/Login/SaveDairyMenu', 
  getDairyMenu: '/Login/GetDairyMenu',
  saveMyDairyUserAccess: '/Login/SaveMyDairyUserAccess',
  getUserAccess: '/Login/GetUserAccess',
  saveDpuSettings: '/Login/SaveDPUSettings', 
  getDpuSettings: '/Login/GetDPUSettings', 
  // Eko Milk Settings 
  settingsCorrection: '/Login/SettingsCorrection',
  getEkoCorrectionRecords: '/Login/GetEkoCorrectionRecords', 
  correctorSample: '/Login/correctorSample',
  getCorrectorRecords: '/Login/GetCorrectorRecords', 
  updateCorrectorFlag: '/Login/UpdateCorrectorFlag', 
  updateEkoCorrectionFlag: '/Login/UpdateEkoCorrectionFlag', 

  getSalesPurchase: '/Login/GetSalesPurchase',
salePurchaseSave: '/Login/SalePurchaseSave',
deleteSalesPurchase: '/Login/DeleteSalesPurchase',
  // Milk Purchase Party + Tanker Dispatch (POST, body = { payload: XOR+base64 of the JSON })
  addMilkPurchaseParty: '/Login/AddMilkPurchaseParty',
  addTankerDispatch: '/Login/AddTankerDispatch',
  milkPurchaseParties: '/Login/MilkPurchaseParties',
  // Milk Reconciliation Report (POST, same sealed body as MilkPurchaseParties). Reply rows carry EntryType D / A.
  // CONFIRM the exact API name with the backend team; it can also be set with VITE_MILK_RECONCILIATION_PATH.
  milkReconciliation: import.meta.env.VITE_MILK_RECONCILIATION_PATH || '/Login/GetTankerDispatch',
} as const;