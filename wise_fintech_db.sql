-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Generation Time: Oct 16, 2026 at 08:46 AM
-- Server version: 8.0.41
-- PHP Version: 8.0.30

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `wise_fintech_db`
--

-- --------------------------------------------------------

--
-- Table structure for table `accounts`
--

CREATE TABLE `accounts` (
  `account_id` int NOT NULL,
  `customer_id` int NOT NULL,
  `currency_code` char(3) NOT NULL,
  `balance` decimal(18,2) NOT NULL DEFAULT '0.00',
  `account_status` varchar(20) NOT NULL DEFAULT 'ACTIVE'
) ;

--
-- Dumping data for table `accounts`
--

INSERT INTO `accounts` (`account_id`, `customer_id`, `currency_code`, `balance`, `account_status`) VALUES
(1, 1, 'USD', 1500.00, 'ACTIVE'),
(2, 2, 'GBP', 1200.00, 'ACTIVE'),
(3, 3, 'EUR', 850.00, 'ACTIVE'),
(4, 4, 'PKR', 125000.00, 'ACTIVE'),
(5, 5, 'USD', 3000.00, 'ACTIVE'),
(6, 2, 'EUR', 450.00, 'ACTIVE'),
(7, 3, 'GBP', 600.00, 'ACTIVE'),
(8, 1, 'PKR', 90000.00, 'ACTIVE');

-- --------------------------------------------------------

--
-- Table structure for table `compliance_verifications`
--

CREATE TABLE `compliance_verifications` (
  `verification_id` int NOT NULL,
  `customer_id` int NOT NULL,
  `verification_status` varchar(20) NOT NULL,
  `document_type` varchar(40) NOT NULL,
  `verified_at` datetime DEFAULT NULL
) ;

--
-- Dumping data for table `compliance_verifications`
--

INSERT INTO `compliance_verifications` (`verification_id`, `customer_id`, `verification_status`, `document_type`, `verified_at`) VALUES
(1, 1, 'VERIFIED', 'PASSPORT', '2026-09-25 10:00:00'),
(2, 2, 'VERIFIED', 'PASSPORT', '2026-09-26 10:00:00'),
(3, 3, 'PENDING', 'NATIONAL_ID', NULL),
(4, 4, 'VERIFIED', 'NATIONAL_ID', '2026-09-27 10:00:00'),
(5, 5, 'REJECTED', 'PASSPORT', NULL);

-- --------------------------------------------------------

--
-- Table structure for table `customers`
--

CREATE TABLE `customers` (
  `customer_id` int NOT NULL,
  `full_name` varchar(100) NOT NULL,
  `email` varchar(150) NOT NULL,
  `country` varchar(60) NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Dumping data for table `customers`
--

INSERT INTO `customers` (`customer_id`, `full_name`, `email`, `country`, `created_at`) VALUES
(1, 'Ali Khan', 'ali@example.test', 'Pakistan', '2026-10-15 23:37:16'),
(2, 'Sara Ahmed', 'sara@example.test', 'United Kingdom', '2026-10-15 23:37:16'),
(3, 'Hamza Malik', 'hamza@example.test', 'Germany', '2026-10-15 23:37:16'),
(4, 'Ayesha Noor', 'ayesha@example.test', 'Pakistan', '2026-10-15 23:37:16'),
(5, 'Bilal Raza', 'bilal@example.test', 'United States', '2026-10-15 23:37:16');

-- --------------------------------------------------------

--
-- Table structure for table `exchange_rates`
--

CREATE TABLE `exchange_rates` (
  `rate_id` int NOT NULL,
  `from_currency` char(3) NOT NULL,
  `to_currency` char(3) NOT NULL,
  `rate_value` decimal(20,8) NOT NULL,
  `rate_timestamp` datetime NOT NULL
) ;

--
-- Dumping data for table `exchange_rates`
--

INSERT INTO `exchange_rates` (`rate_id`, `from_currency`, `to_currency`, `rate_value`, `rate_timestamp`) VALUES
(1, 'USD', 'GBP', 0.78000000, '2026-10-01 09:00:00'),
(2, 'USD', 'EUR', 0.92000000, '2026-10-01 09:05:00'),
(3, 'GBP', 'PKR', 365.00000000, '2026-10-01 09:10:00'),
(4, 'EUR', 'PKR', 305.00000000, '2026-10-01 09:15:00'),
(5, 'PKR', 'USD', 0.00355000, '2026-10-01 09:20:00');

-- --------------------------------------------------------

--
-- Table structure for table `transaction_records`
--

CREATE TABLE `transaction_records` (
  `record_id` int NOT NULL,
  `transfer_id` int NOT NULL,
  `event_status` varchar(20) NOT NULL,
  `event_note` varchar(255) DEFAULT NULL,
  `created_at` datetime NOT NULL
) ;

--
-- Dumping data for table `transaction_records`
--

INSERT INTO `transaction_records` (`record_id`, `transfer_id`, `event_status`, `event_note`, `created_at`) VALUES
(1, 1, 'PENDING', 'Request created', '2026-10-02 10:00:00'),
(2, 1, 'PROCESSING', 'Checks passed', '2026-10-02 10:01:00'),
(3, 1, 'COMPLETED', 'Transfer marked complete', '2026-10-02 10:02:00'),
(4, 2, 'PENDING', 'Awaiting processing', '2026-10-02 11:00:00'),
(5, 3, 'PENDING', 'Request created', '2026-10-03 12:00:00'),
(6, 3, 'FAILED', 'Illustrative payment failure', '2026-10-03 12:01:00'),
(7, 4, 'COMPLETED', 'Transfer marked complete', '2026-10-03 13:05:00'),
(8, 5, 'COMPLETED', 'Transfer marked complete', '2026-10-04 14:05:00'),
(9, 6, 'PENDING', 'Request created', '2026-10-04 15:00:00'),
(10, 6, 'FAILED', 'Illustrative validation failure', '2026-10-04 15:01:00'),
(11, 7, 'PROCESSING', 'Checks passed', '2026-10-05 16:01:00'),
(12, 7, 'COMPLETED', 'Transfer marked complete', '2026-10-05 16:02:00');

-- --------------------------------------------------------

--
-- Table structure for table `transfers`
--

CREATE TABLE `transfers` (
  `transfer_id` int NOT NULL,
  `sender_account_id` int NOT NULL,
  `recipient_account_id` int NOT NULL,
  `rate_id` int NOT NULL,
  `source_currency` char(3) NOT NULL,
  `destination_currency` char(3) NOT NULL,
  `source_amount` decimal(18,2) NOT NULL,
  `applied_rate` decimal(20,8) NOT NULL,
  `destination_amount` decimal(18,2) NOT NULL,
  `fee_amount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `status` varchar(20) NOT NULL DEFAULT 'PENDING',
  `idempotency_key` varchar(80) NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP
) ;

--
-- Dumping data for table `transfers`
--

INSERT INTO `transfers` (`transfer_id`, `sender_account_id`, `recipient_account_id`, `rate_id`, `source_currency`, `destination_currency`, `source_amount`, `applied_rate`, `destination_amount`, `fee_amount`, `status`, `idempotency_key`, `created_at`) VALUES
(1, 1, 2, 1, 'USD', 'GBP', 100.00, 0.78000000, 78.00, 2.00, 'COMPLETED', 'wise-demo-001', '2026-10-02 10:00:00'),
(2, 5, 6, 2, 'USD', 'EUR', 200.00, 0.92000000, 184.00, 4.00, 'PENDING', 'wise-demo-002', '2026-10-02 11:00:00'),
(3, 7, 4, 3, 'GBP', 'PKR', 50.00, 365.00000000, 18250.00, 1.50, 'FAILED', 'wise-demo-003', '2026-10-03 12:00:00'),
(4, 3, 8, 4, 'EUR', 'PKR', 80.00, 305.00000000, 24400.00, 2.50, 'COMPLETED', 'wise-demo-004', '2026-10-03 13:00:00'),
(5, 4, 1, 5, 'PKR', 'USD', 20000.00, 0.00355000, 71.00, 200.00, 'COMPLETED', 'wise-demo-005', '2026-10-04 14:00:00'),
(6, 1, 6, 2, 'USD', 'EUR', 65.00, 0.92000000, 59.80, 1.00, 'FAILED', 'wise-demo-006', '2026-10-04 15:00:00'),
(7, 7, 8, 3, 'GBP', 'PKR', 40.00, 365.00000000, 14600.00, 1.00, 'COMPLETED', 'wise-demo-007', '2026-10-05 16:00:00');

--
-- Indexes for dumped tables
--

--
-- Indexes for table `accounts`
--
ALTER TABLE `accounts`
  ADD PRIMARY KEY (`account_id`),
  ADD UNIQUE KEY `uq_customer_currency` (`customer_id`,`currency_code`);

--
-- Indexes for table `compliance_verifications`
--
ALTER TABLE `compliance_verifications`
  ADD PRIMARY KEY (`verification_id`),
  ADD KEY `fk_verification_customer` (`customer_id`);

--
-- Indexes for table `customers`
--
ALTER TABLE `customers`
  ADD PRIMARY KEY (`customer_id`),
  ADD UNIQUE KEY `email` (`email`);

--
-- Indexes for table `exchange_rates`
--
ALTER TABLE `exchange_rates`
  ADD PRIMARY KEY (`rate_id`),
  ADD KEY `idx_currency_pair_time` (`from_currency`,`to_currency`,`rate_timestamp`);

--
-- Indexes for table `transaction_records`
--
ALTER TABLE `transaction_records`
  ADD PRIMARY KEY (`record_id`),
  ADD KEY `idx_record_transfer_time` (`transfer_id`,`created_at`);

--
-- Indexes for table `transfers`
--
ALTER TABLE `transfers`
  ADD PRIMARY KEY (`transfer_id`),
  ADD UNIQUE KEY `idempotency_key` (`idempotency_key`),
  ADD KEY `fk_transfer_sender` (`sender_account_id`),
  ADD KEY `fk_transfer_recipient` (`recipient_account_id`),
  ADD KEY `fk_transfer_rate` (`rate_id`),
  ADD KEY `idx_transfer_created` (`created_at`),
  ADD KEY `idx_transfer_status` (`status`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `accounts`
--
ALTER TABLE `accounts`
  MODIFY `account_id` int NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `compliance_verifications`
--
ALTER TABLE `compliance_verifications`
  MODIFY `verification_id` int NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `customers`
--
ALTER TABLE `customers`
  MODIFY `customer_id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=6;

--
-- AUTO_INCREMENT for table `exchange_rates`
--
ALTER TABLE `exchange_rates`
  MODIFY `rate_id` int NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `transaction_records`
--
ALTER TABLE `transaction_records`
  MODIFY `record_id` int NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `transfers`
--
ALTER TABLE `transfers`
  MODIFY `transfer_id` int NOT NULL AUTO_INCREMENT;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `accounts`
--
ALTER TABLE `accounts`
  ADD CONSTRAINT `fk_account_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`customer_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `compliance_verifications`
--
ALTER TABLE `compliance_verifications`
  ADD CONSTRAINT `fk_verification_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`customer_id`) ON DELETE RESTRICT;

--
-- Constraints for table `transaction_records`
--
ALTER TABLE `transaction_records`
  ADD CONSTRAINT `fk_record_transfer` FOREIGN KEY (`transfer_id`) REFERENCES `transfers` (`transfer_id`) ON DELETE RESTRICT;

--
-- Constraints for table `transfers`
--
ALTER TABLE `transfers`
  ADD CONSTRAINT `fk_transfer_rate` FOREIGN KEY (`rate_id`) REFERENCES `exchange_rates` (`rate_id`) ON DELETE RESTRICT,
  ADD CONSTRAINT `fk_transfer_recipient` FOREIGN KEY (`recipient_account_id`) REFERENCES `accounts` (`account_id`) ON DELETE RESTRICT,
  ADD CONSTRAINT `fk_transfer_sender` FOREIGN KEY (`sender_account_id`) REFERENCES `accounts` (`account_id`) ON DELETE RESTRICT;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
